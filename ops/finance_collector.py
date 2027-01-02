"""Private Linux host adapter. Import with portal/server on PYTHONPATH, never in a web worker."""
import fcntl
import hashlib
import json
import logging
import os
import re
import select
import socket
import socketserver
import stat
import struct
import threading
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit

from finance_collection import ObservationBlocked, collect_observation


_ORIGINS = {'novo': 'app.novo.co', 'crimson': 'crimson.doordash.com'}


def _directory(path, private=True):
    path = Path(path)
    info = path.stat()
    if (path.resolve() != path or not stat.S_ISDIR(info.st_mode) or info.st_uid != os.geteuid()
            or info.st_mode & (0o077 if private else 0o022)):
        raise ValueError('Unsafe collector directory')
    return path


def _object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError('Duplicate field')
    return result


def _load(raw):
    return json.loads(raw.decode('utf-8'), object_pairs_hook=_object)


def _key(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False)


def _origin(url, provider):
    parsed = urlsplit(url)
    return parsed.scheme == 'https' and parsed.netloc == _ORIGINS[provider]


def private_json(path, limit=8192):
    path = Path(path)
    _directory(path.parent)
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as stream:
        info = os.fstat(fd)
        if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.geteuid() or info.st_nlink != 1
                or stat.S_IMODE(info.st_mode) != 0o600 or info.st_size > limit):
            raise ValueError('Unsafe private file')
        raw = stream.read(limit + 1)
    if len(raw) > limit:
        raise ValueError('Oversized private file')
    return _load(raw)


class Collector:
    """Assignment and transport factories come from the private host, never from requests."""
    def __init__(self, feed, state, assignment, transports):
        self.feed = _directory(feed)
        self.state = _directory(state, private=False)  # existing per-provider lock directory
        self.assignment = _key(assignment)
        base = json.loads(self.assignment)
        accounts = base.pop('accounts')
        if set(base) != {'installationId', 'businessId', 'actor', 'revision'} or not 1 <= len(accounts) <= 2:
            raise ValueError('Invalid assignment')
        self.scopes = {}
        for account in accounts:
            provider = account['provider']
            if (set(account) != {'provider', 'accountRef', 'currency', 'maxAgeSeconds', 'deadlineMs'}
                    or provider not in _ORIGINS or provider in self.scopes or account['currency'] != 'USD'
                    or not all(isinstance(x, str) and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}', x)
                               for x in (*base.values(), account['accountRef']))
                    or type(account['deadlineMs']) is not int or not 1 <= account['deadlineMs'] <= 30000
                    or type(account['maxAgeSeconds']) is not int or not 1 <= account['maxAgeSeconds'] <= 900):
                raise ValueError('Invalid assigned account')
            self.scopes[provider] = {**base, **account}
        self.transports = dict(transports)

    def permitted(self, provider):
        try:
            grant = private_json(self.feed / 'finance-grant.json')
            return (grant['schema'] == 'portal.finance.grant.v1'
                    and _key(grant['scope']) == self.assignment and type(grant['expiresAtMs']) is int
                    and time.time_ns() // 1000000 < grant['expiresAtMs'] <= 2**53 - 1
                    and all(isinstance(grant[k], list) and provider in grant[k] for k in ('observe', 'collect')))
        except (OSError, ValueError, TypeError, KeyError, RecursionError):
            return False

    def handle(self, message, disconnected):
        if (not isinstance(message, dict) or set(message) != {'schema', 'scope', 'requestId', 'trigger'}
                or message['schema'] != 'portal.finance.collect.v1' or message['trigger'] != 'manual'
                or not isinstance(message['requestId'], str)
                or not re.fullmatch(r'[A-Za-z0-9_.:-]{1,120}', message['requestId'])):
            raise ValueError('Invalid request')
        scope = message['scope']
        provider = scope['provider']
        if _key(scope) != _key(self.scopes[provider]):
            raise ValueError('Unassigned account')
        deadline = time.monotonic() + scope['deadlineMs'] / 1000
        def active():
            if provider == 'novo' and os.path.lexists(self.state / '.novo_login_pause'):
                return False
            return time.monotonic() < deadline and not disconnected() and self.permitted(provider)
        try:
            observation = self._once(scope, message['requestId'], deadline, active)
            if not active():
                raise ObservationBlocked('revoked')
        except ObservationBlocked as exc:
            reason = str(exc)
            allowed = ('login_pause', 'login_blocked', 'revoked', 'partial', 'stale', 'timeout')
            observation = {**scope, 'lastAttempt': reason if reason in allowed else 'unavailable'}
        return {'schema': 'portal.finance.result.v1', 'trigger': 'manual',
                'requestId': message['requestId'], 'observation': observation}

    def _once(self, scope, request, deadline, active):
        provider = scope['provider']
        if provider == 'novo' and os.path.lexists(self.state / '.novo_login_pause') and self.permitted(provider):
            raise ObservationBlocked('login_pause')
        if not active():
            raise ObservationBlocked('revoked')
        fd = os.open(self.state / (provider + '.read.lock'), os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
        with os.fdopen(fd, 'wb'):
            lock = os.fstat(fd)
            if not stat.S_ISREG(lock.st_mode) or lock.st_uid != os.geteuid() or lock.st_nlink != 1:
                raise ObservationBlocked('unavailable')
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise ObservationBlocked('unavailable') from None
            factory = self.transports.get(provider)
            if not factory or not active():
                raise ObservationBlocked('unavailable')
            # Admission tombstone only. Portal owns the receipt. A crash must never cause a second capture.
            digest = hashlib.sha256(_key([scope, request]).encode()).hexdigest()
            try:
                token = os.open(self.state / ('admitted-' + digest), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            except FileExistsError:
                raise ObservationBlocked('unavailable') from None
            os.close(token)
            directory = os.open(self.state, os.O_DIRECTORY | os.O_RDONLY)
            try:
                os.fsync(directory)
            finally:
                os.close(directory)
            started = datetime.now(timezone.utc)
            if not active():
                raise ObservationBlocked('revoked')
            with factory(deadline, active) as transport:
                def capture(session):
                    packet = transport.capture(session)
                    if not _origin(packet['url'], provider):
                        raise ObservationBlocked('unavailable')
                    return packet
                result = collect_observation(scope, session=transport.session,
                    inspect_session=getattr(transport, 'inspect_session', None), capture=capture,
                    initial_origin=lambda url: _origin(url, provider),
                    authorized=lambda binding: active() and transport.authorized(binding) is True)
            doc = result['document']
            observed = (doc['sources']['Novo'] if provider == 'novo' else doc)['observed_at']
            if not started <= datetime.fromisoformat(observed) <= datetime.fromisoformat(result['verifiedAt']) <= datetime.now(timezone.utc):
                raise ObservationBlocked('stale')
            return result


class _Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Never write a request line, payload or provider exception to logs.

    def do_POST(self):
        try:
            lengths = self.headers.get_all('Content-Length', [])
            if (self.path != '/collect' or self.headers.get_all('Content-Type') != ['application/json']
                    or 'Transfer-Encoding' in self.headers or len(lengths) != 1 or not 0 < int(lengths[0]) <= 8192):
                raise ValueError('Invalid framing')
            data = self.rfile.read(int(lengths[0]))
            if len(data) != int(lengths[0]):
                raise ValueError('Truncated request')
            result = self.server.collector.handle(_load(data), lambda: bool(select.select([self.connection], [], [], 0)[0]))
            body = _key(result).encode()
            status = 200
        except Exception:
            status, body = 403, b'{}'
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class PrivateServer(socketserver.ThreadingUnixStreamServer):
    """One socket per protected feed. Never replace an existing listener."""
    def __init__(self, collector):
        self.collector = collector
        self.slots = threading.BoundedSemaphore(8)
        super().__init__(str(collector.feed / 'finance.sock'), _Handler, bind_and_activate=False)
        try:
            self.server_bind()
            self.identity = os.lstat(self.server_address)
            os.chmod(self.server_address, 0o600)
            self.server_activate()
        except Exception:
            self.server_close()
            raise

    def verify_request(self, request, address):
        request.settimeout(3)
        _, uid, _ = struct.unpack('3i', request.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, 12))
        return uid == os.geteuid() and self.slots.acquire(blocking=False)

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()

    def handle_error(self, request, address):
        logging.warning('finance_collector_connection_failed')

    def server_close(self):
        super().server_close()
        if hasattr(self, 'identity') and os.path.lexists(self.server_address) and os.path.samestat(self.identity, os.lstat(self.server_address)):
            os.unlink(self.server_address)
