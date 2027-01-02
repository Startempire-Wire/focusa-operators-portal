"""Read already-enrolled private UIAI sessions. No login, navigation, screenshots or page scripts."""
import argparse
import hashlib
import json
import re
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from http.client import HTTPConnection
from pathlib import Path

from finance_collection import ObservationBlocked, available_amount
from finance_collector import Collector, PrivateServer, _key, _load, _origin, private_json


def loopback(port, session, selector, remaining):
    # No environment proxy, redirects, JS evaluation or arbitrary URL from the client.
    client = HTTPConnection('127.0.0.1', port, timeout=min(remaining, 3))
    path = '/api/session/' + session + '/'
    try:
        if selector is None:
            client.request('GET', path)
        else:
            client.request('POST', path + 'text', json.dumps({'selector': selector}), {'Content-Type':'application/json'})
        response = client.getresponse()
        if response.status != 200 or response.headers.get_content_type() != 'application/json':
            raise ObservationBlocked('unavailable')
        data = response.read(8193)
        if len(data) > 8192:
            raise ObservationBlocked('unavailable')
        return _load(data)
    finally:
        client.close()


class AssignedSession:
    def __init__(self, config, current, deadline, active, request=loopback):
        self.config, self.current, self.deadline, self.active = config, current, deadline, active
        self.request = request
        self.session = config['session']
        self.binding = config['binding']
        self.fields = config['selectors']
        if (not re.fullmatch(r'[a-zA-Z0-9_-]{1,128}', self.session)
                or type(config['port']) is not int or not 1 <= config['port'] <= 65535
                or not isinstance(config['accountLabel'], str) or not config['accountLabel'].strip()
                or not isinstance(config['createdAt'], str) or not config['createdAt']
                or set(self.fields) != {'account', 'balance', 'asOf'}
                or len(set(self.fields.values())) != 3
                or any(not isinstance(v, str) or not v.strip() or len(v)>256 for v in self.fields.values())):
            raise ObservationBlocked('binding_mismatch')

    def authorized(self, scope):
        return (scope == self.binding and self.active() and self.deadline > time.monotonic()
                and self.current() == self.config)

    def read(self, field=None):
        if not self.authorized(self.binding):
            raise ObservationBlocked('revoked')
        selector = self.fields[field] if field else None
        data = self.request(self.config['port'], self.session, selector, self.deadline - time.monotonic())
        if field:
            if data.get('selector') != selector or not isinstance(data.get('text'), str):
                raise ObservationBlocked('partial')
            return data['text'].strip()
        if (data.get('id') != self.session or data.get('actor_ref') != self.binding['actor']
                or data.get('created_at') != self.config['createdAt'] or data.get('lease_state') != 'ACTIVE'
                or data.get('auth_challenge') or not _origin(data.get('url', ''), self.binding['provider'])):
            raise ObservationBlocked('login_blocked')
        return data

    def inspect_session(self, session, timeout):
        if session != self.session or timeout <= 0:
            raise ObservationBlocked('binding_mismatch')
        meta = self.read()
        if self.read('account') != self.config['accountLabel']:
            raise ObservationBlocked('binding_mismatch')
        return dict(session_id=session, actor_ref=meta['actor_ref'], lease_state='ACTIVE', url=meta['url'],
                    account_ref=self.binding['accountRef'], authenticated=True, nav_count=meta['nav_count'])

    def capture(self, session):
        before = self.inspect_session(session, self.deadline - time.monotonic())
        # A cached dashboard is not a fresh observation. Require bank-sourced time
        # around the same balance and let the collector enforce admission time.
        at = self.read('asOf')
        value = self.read('balance')
        if at != self.read('asOf') or before != self.inspect_session(session, self.deadline - time.monotonic()):
            raise ObservationBlocked('partial')
        if not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)', at):
            raise ObservationBlocked('invalid_time')
        packet = {**before, 'scope':self.binding, 'balanceKind':'available', 'observed_at':at,
                  'verifiedAt':datetime.now(timezone.utc).isoformat(),
                  'proofRef':hashlib.sha256(_key([self.binding, self.session, at]).encode()).hexdigest()}
        if self.binding['provider'] == 'novo':
            packet.update(available_usd=available_amount([value]), coverage='fresh', freshness='fresh')
        else:
            packet.update(available_elements=[value])
        return packet


def session_factory(path, request=loopback):
    def current():
        try:
            return private_json(path)
        except (OSError, ValueError, RecursionError):
            raise ObservationBlocked('unavailable') from None
    @contextmanager
    def open_session(deadline, active):
        yield AssignedSession(current(), current, deadline, active, request)
    return open_session


def build_collector(feed, state, private):
    if private.resolve().is_relative_to(feed.resolve()):
        raise ValueError('Session bindings must stay outside the feed')
    assignment = private_json(private / 'assignment.json')
    factories = {provider: session_factory(private / (provider + '.json')) for provider in ('novo', 'crimson')}
    return Collector(feed, state, assignment, factories)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('feed','state','private'):
        parser.add_argument('--'+key, type=Path, required=True)
    args = parser.parse_args()
    with PrivateServer(build_collector(args.feed, args.state, args.private)) as server:
        server.serve_forever()
