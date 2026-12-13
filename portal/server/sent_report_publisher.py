"""Portable, source-verified historical report projection. Never sends mail.

An existing authorized producer supplies the source and verifier. Account,
audience, title policy, timezone and protected storage are explicit inputs.
No provider login, default customer, scheduler or deployment is implemented.
"""
import base64
import datetime as dt
import hashlib
import json
import os
import re
import stat
import tempfile
from email.utils import getaddresses, parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from zoneinfo import ZoneInfo


class ReportProjectionError(ValueError):
    pass


def _fail(code):
    raise ReportProjectionError(code)


def _address(value):
    if not isinstance(value, str) or len(value) > 254 or "\n" in value or "\r" in value:
        _fail("invalid_report_account")
    parsed = getaddresses([value])
    if len(parsed) != 1 or parsed[0][0] or parsed[0][1] != value or not re.fullmatch(r"[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+", value):
        _fail("invalid_report_account")
    return value.lower()


class _PlainText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self.hidden = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self.hidden += 1
        elif not self.hidden and tag in {"p", "div", "h1", "h2", "h3", "li", "br", "tr"}:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in {"script", "style"}:
            self.hidden = max(0, self.hidden - 1)
        elif not self.hidden and tag in {"p", "div", "h1", "h2", "h3", "li", "tr"}:
            self.parts.append("\n")

    def handle_data(self, value):
        if not self.hidden:
            self.parts.append(value)


class SentReportPublisher:
    """Append an immutable report after exact source/audience verification.

    verify_source(request) must attest verified=True and the exact installationId,
    account, provider and messageId, plus a nonempty sourceRef. Its authority
    comes from the existing source owner, not a browser or report title.
    """
    def __init__(self, *, installation_id, provider, account, root,
                 allowed_senders, allowed_cc, classify_title, verify_source,
                 timezone, now=lambda: dt.datetime.now(dt.timezone.utc)):
        if not isinstance(installation_id, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.:@+-]{0,127}", installation_id):
            _fail("explicit_report_installation_required")
        if not isinstance(provider, str) or not re.fullmatch(r"[a-z][a-z0-9-]{0,39}", provider):
            _fail("explicit_report_provider_required")
        if not callable(classify_title) or not callable(verify_source) or not callable(now):
            _fail("explicit_report_policy_and_verifier_required")
        if not isinstance(allowed_senders, (list, tuple)) or not allowed_senders or len(allowed_senders) > 30 or not isinstance(allowed_cc, (list, tuple)) or len(allowed_cc) > 30:
            _fail("explicit_report_audience_required")
        self.installation_id, self.provider, self.account = installation_id, provider, _address(account)
        self.allowed_senders = frozenset(_address(a) for a in allowed_senders)
        self.allowed_cc = frozenset(_address(a) for a in allowed_cc)
        self.root = Path(root)
        if not self.root.is_absolute() or self.root == self.root.parent or self.root != self.root.resolve():
            _fail("explicit_canonical_report_root_required")
        self.zone = ZoneInfo(timezone)
        self.classify_title, self.verify_source, self.now = classify_title, verify_source, now

    @staticmethod
    def _headers(data, message):
        raw = data.get("headers") or message.get("headers") or message.get("payload", {}).get("headers") or {}
        if isinstance(raw, list):
            if len(raw) > 100 or any(not isinstance(x, dict) or not isinstance(x.get("name"), str) or not isinstance(x.get("value"), str) for x in raw):
                _fail("invalid_report_headers")
            pairs = [(x["name"].lower(), x["value"]) for x in raw]
        elif isinstance(raw, dict):
            pairs = [(k.lower(), v) for k, v in raw.items() if isinstance(k, str)]
            if len(pairs) != len(raw):
                _fail("invalid_report_headers")
        else:
            _fail("invalid_report_headers")
        if len(pairs) > 100:
            _fail("invalid_report_headers")
        # Repeated transport headers such as Received are legitimate. Only
        # interpretation-bearing report headers participate in this projection.
        pairs = [(k, v) for k, v in pairs if k in {"from", "to", "cc", "bcc", "subject", "date"}]
        if len({k for k, _ in pairs}) != len(pairs) or any(not isinstance(v, str) or len(v) > 2000 or "\r" in v or "\n" in v for _, v in pairs):
            _fail("invalid_report_headers")
        return dict(pairs)

    @staticmethod
    def _body(data, message):
        count = 0

        def find(payload, mime, depth=0):
            nonlocal count
            count += 1
            if depth > 12 or count > 100 or not isinstance(payload, dict):
                _fail("report_mime_bound")
            if payload.get("mimeType") == mime:
                raw = payload.get("body", {}).get("data", "")
                if not isinstance(raw, str) or len(raw) > 500000:
                    _fail("report_body_bound")
                if raw:
                    try:
                        return base64.b64decode(raw + "=" * (-len(raw) % 4), altchars=b"-_", validate=True).decode("utf-8")
                    except (ValueError, UnicodeError):
                        _fail("invalid_report_body")
            parts = payload.get("parts", [])
            if not isinstance(parts, list):
                _fail("invalid_report_mime")
            for part in parts:
                result = find(part, mime, depth + 1)
                if result:
                    return result
            return ""

        payload = message.get("payload", {})
        text = find(payload, "text/plain")
        if not text:
            text = data.get("body") or message.get("body") or find(payload, "text/html")
        if not isinstance(text, str) or not text.strip() or len(text) > 300000:
            _fail("report_body_unavailable")
        if re.search(r"<(?:html|body|div|p|script|style)\b", text, re.I):
            parser = _PlainText()
            parser.feed(text)
            text = re.sub(r"\n[ \t]*\n(?:[ \t]*\n)+", "\n\n", "".join(parser.parts)).strip()
        if not text.strip():
            _fail("report_body_unavailable")
        return text

    @staticmethod
    def _read(path):
        try:
            if path.is_symlink():
                _fail("report_store_symlink_refused")
            fd = os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0))
            try:
                meta = os.fstat(fd)
                if not stat.S_ISREG(meta.st_mode) or meta.st_size > 500000:
                    _fail("report_store_file_bound")
                with os.fdopen(fd, "r", encoding="utf-8", closefd=False) as stream:
                    return json.load(stream)
            finally:
                os.close(fd)
        except (OSError, json.JSONDecodeError):
            _fail("report_store_unavailable")

    @staticmethod
    def _append(path, value):
        raw = json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()
        if len(raw) > 500000:
            _fail("report_record_bound")
        fd, temporary = tempfile.mkstemp(dir=path.parent, prefix=".report-", suffix=".tmp")
        try:
            with os.fdopen(fd, "wb") as stream:
                stream.write(raw)
                stream.flush()
                os.fsync(stream.fileno())
            try:
                os.link(temporary, path)
                if os.name == "posix":
                    directory = os.open(path.parent, os.O_RDONLY | getattr(os, "O_DIRECTORY", 0))
                    try:
                        os.fsync(directory)
                    finally:
                        os.close(directory)
                return True
            except FileExistsError:
                return False
        finally:
            os.unlink(temporary)

    def _store(self):
        if self.root != self.root.resolve() or not self.root.parent.is_dir():
            _fail("report_root_changed")
        self.root.mkdir(mode=0o700, exist_ok=True)
        meta = self.root.stat()
        if not stat.S_ISDIR(meta.st_mode) or stat.S_IMODE(meta.st_mode) & 0o077:
            _fail("private_report_root_required")
        binding = {"schema": "portal-report-store.v1", "installationId": self.installation_id,
                   "provider": self.provider, "account": self.account}
        marker = self.root / ".report-store-scope.json"
        if not marker.exists() and any(re.fullmatch(r"[a-f0-9]{32}\.json", p.name) for p in self.root.iterdir()):
            _fail("unbound_report_store_requires_migration")
        if not self._append(marker, binding) and self._read(marker) != binding:
            _fail("report_store_scope_mismatch")

    def publish(self, data):
        if not isinstance(data, dict) or len(json.dumps(data).encode()) > 2000000:
            _fail("report_source_bound")
        message = data.get("message", data)
        if not isinstance(message, dict):
            _fail("invalid_report_source")
        if not isinstance(message.get("payload", {}), dict):
            _fail("invalid_report_mime")
        labels = message.get("labelIds", [])
        if not isinstance(labels, list) or len(labels) > 100 or any(not isinstance(label, str) for label in labels):
            _fail("sent_source_not_verified")
        message_id = message.get("id") or data.get("id")
        if not isinstance(message_id, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.:@-]{0,199}", message_id) or "SENT" not in labels:
            _fail("sent_source_not_verified")
        scope = {"installationId": self.installation_id, "provider": self.provider,
                 "account": self.account, "messageId": message_id}
        proof = self.verify_source({**scope, "source": data})
        if not isinstance(proof, dict) or proof.get("verified") is not True or any(proof.get(k) != v for k, v in scope.items()) or not isinstance(proof.get("sourceRef"), str) or not proof["sourceRef"]:
            _fail("report_source_proof_mismatch")
        headers = self._headers(data, message)
        addresses = lambda name: [a.lower() for _, a in getaddresses([headers.get(name, "")]) if a]
        if addresses("to") != [self.account] or any(a not in self.allowed_cc for a in addresses("cc")) or headers.get("bcc", "").strip() or len(addresses("from")) != 1 or addresses("from")[0] not in self.allowed_senders:
            _fail("report_audience_mismatch")
        title = headers.get("subject", "")
        if not title.strip() or len(title) > 500:
            _fail("invalid_report_title")
        kind = self.classify_title(title)
        if kind not in {"morning", "weekly", "weekend"}:
            _fail("report_title_not_classified")
        text = self._body(data, message)
        try:
            if message.get("internalDate"):
                sent = dt.datetime.fromtimestamp(int(message["internalDate"]) / 1000, dt.timezone.utc)
            else:
                sent = parsedate_to_datetime(headers["date"])
                if sent.tzinfo is None:
                    _fail("report_time_unqualified")
                sent = sent.astimezone(dt.timezone.utc)
            now = self.now()
            if now.tzinfo is None or sent > now + dt.timedelta(seconds=60):
                _fail("report_time_unqualified")
        except (KeyError, ValueError, OverflowError, TypeError):
            _fail("report_time_unqualified")
        key = hashlib.sha256((self.provider + ":" + self.account + ":" + message_id).encode()).hexdigest()[:32]
        row = {"schema": "portable.business-report.v1", "installationId": self.installation_id,
               "id": key, "kind": kind, "title": title, "reportDate": sent.astimezone(self.zone).date().isoformat(),
               "sentAt": sent.isoformat(), "text": text, "sourceState": "sent_verified",
               "recipient": self.account, "messageId": message_id,
               "bodySha256": hashlib.sha256(text.encode()).hexdigest(), "publishedAt": now.isoformat()}
        # Fail before even creating the protected directory for an oversized record.
        if len(json.dumps(row, ensure_ascii=False).encode()) > 500000:
            _fail("report_record_bound")
        self._store()
        target = self.root / (key + ".json")
        created = self._append(target, row)
        if not created:
            old = self._read(target)
            if any(old.get(k) != row[k] for k in row if k != "publishedAt"):
                _fail("original_report_conflict")
        return {"id": key, "kind": kind, "state": "published" if created else "already_published",
                "historical": True, "deliveryRechecked": False}
