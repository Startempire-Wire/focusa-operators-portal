"""Synthetic standard-library tests; no mailbox, credentials or live storage."""
import base64
import copy
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import runpy
import tempfile
import unittest

MODULE = runpy.run_path(str(Path(__file__).resolve().parents[1] / "server" / "sent_report_publisher.py"))
Publisher, Rejected = MODULE["SentReportPublisher"], MODULE["ReportProjectionError"]
NOW = dt.datetime(2026, 12, 13, 0, 30, tzinfo=dt.timezone.utc)


class PublisherTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="portable-report-")
        self.parent = Path(self.temp.name).resolve()
        self.addCleanup(self.temp.cleanup)

    def publisher(self, **patch):
        def proof(request):
            return {**{k: request[k] for k in ("installationId", "provider", "account", "messageId")},
                    "verified": True, "sourceRef": "synthetic-sent-source"}
        options = dict(installation_id="office-a", provider="mail-provider", account="owner@example.test",
                       root=self.parent / "reports", allowed_senders=["owner@example.test"],
                       allowed_cc=["reviewer@example.test"], classify_title=lambda title: "morning" if title.startswith("Morning report") else None,
                       verify_source=proof, timezone="America/Los_Angeles", now=lambda: NOW)
        options.update(patch)
        return Publisher(**options)

    def source(self, **patch):
        value = {"message": {"id": "abcdef123456", "labelIds": ["SENT"], "internalDate": str(int(NOW.timestamp() * 1000)),
                             "headers": {"From": "owner@example.test", "To": "owner@example.test", "Cc": "reviewer@example.test", "Subject": "Morning report: original"},
                             "payload": {"mimeType": "text/plain", "body": {"data": base64.urlsafe_b64encode(b"Exact original report\nSecond line").decode().rstrip("=")}}}}
        value["message"].update(patch)
        return value

    def test_real_record_format_original_body_hash_and_source_local_date(self):
        p = self.publisher()
        receipt = p.publish(self.source())
        row = json.loads((p.root / (receipt["id"] + ".json")).read_text())
        self.assertEqual(row["schema"], "portable.business-report.v1")
        self.assertEqual(row["reportDate"], "2026-12-12")
        self.assertEqual(row["text"], "Exact original report\nSecond line")
        self.assertEqual(row["bodySha256"], hashlib.sha256(row["text"].encode()).hexdigest())
        self.assertFalse(receipt["deliveryRechecked"])
        self.assertNotIn("text", receipt)
        self.assertEqual(os.stat(p.root).st_mode & 0o777, 0o700)
        self.assertEqual(os.stat(p.root / (receipt["id"] + ".json")).st_mode & 0o777, 0o600)

    def test_exact_replay_does_not_rewrite_original(self):
        p = self.publisher()
        first = p.publish(self.source())
        target = p.root / (first["id"] + ".json")
        before, stamp = target.read_bytes(), target.stat().st_mtime_ns
        p.now = lambda: NOW + dt.timedelta(minutes=5)
        self.assertEqual(p.publish(self.source())["state"], "already_published")
        self.assertEqual(target.read_bytes(), before)
        self.assertEqual(target.stat().st_mtime_ns, stamp)

    def test_changed_original_body_title_or_sent_time_conflicts(self):
        for change in ("body", "title", "time"):
            p = self.publisher(root=self.parent / change)
            p.publish(self.source())
            value = self.source()
            if change == "body":
                value["message"]["payload"]["body"]["data"] = base64.urlsafe_b64encode(b"changed").decode()
            elif change == "title":
                value["message"]["headers"]["Subject"] = "Morning report: changed"
            else:
                value["message"]["internalDate"] = str(int(NOW.timestamp() * 1000) - 60000)
            with self.assertRaisesRegex(Rejected, "original_report_conflict"):
                p.publish(value)

    def test_foreign_or_unverified_source_never_creates_store(self):
        for proof in ({"verified": False}, {"verified": True, "installationId": "other"}):
            p = self.publisher(verify_source=lambda request, proof=proof: proof)
            with self.assertRaisesRegex(Rejected, "report_source_proof_mismatch"):
                p.publish(self.source())
            self.assertFalse(p.root.exists())

    def test_missing_or_ambiguous_sent_state_never_creates_store(self):
        p = self.publisher()
        for labels in ([], ["INBOX"], "NOT_SENT", None):
            with self.assertRaises(Rejected):
                p.publish(self.source(labelIds=labels))
        self.assertFalse(p.root.exists())

    def test_recipient_sender_and_hidden_audience_are_explicit(self):
        p = self.publisher()
        for field, value in (("To", "other@example.test"), ("Cc", "foreign@example.test"), ("Bcc", "hidden@example.test"), ("From", "foreign@example.test")):
            data = self.source()
            data["message"]["headers"][field] = value
            with self.assertRaisesRegex(Rejected, "report_audience_mismatch"):
                p.publish(data)
        self.assertFalse(p.root.exists())

    def test_duplicate_and_header_injection_are_rejected(self):
        p = self.publisher()
        data = self.source()
        data["message"]["headers"] = [{"name": "To", "value": "owner@example.test"}, {"name": "to", "value": "other@example.test"}]
        with self.assertRaisesRegex(Rejected, "invalid_report_headers"):
            p.publish(data)
        data = self.source()
        data["message"]["headers"]["Subject"] = "Morning report\nBcc: other@example.test"
        with self.assertRaises(Rejected):
            p.publish(data)

    def test_html_is_plain_text_without_script_or_style_content(self):
        p = self.publisher()
        html = b"<p>Visible &amp; original</p><script>DO_NOT_SAVE</script><style>HIDDEN_STYLE</style><p>Next line</p>"
        source = self.source(payload={"mimeType": "text/html", "body": {"data": base64.urlsafe_b64encode(html).decode()}})
        receipt = p.publish(source)
        text = json.loads((p.root / (receipt["id"] + ".json")).read_text())["text"]
        self.assertIn("Visible & original", text)
        self.assertIn("Next line", text)
        self.assertNotIn("DO_NOT_SAVE", text)
        self.assertNotIn("HIDDEN_STYLE", text)

    def test_repeated_transport_headers_do_not_replace_or_block_report_headers(self):
        data = self.source()
        data["message"]["headers"] = [{"name": k, "value": v} for k, v in data["message"]["headers"].items()]
        data["message"]["headers"] += [{"name": "Received", "value": "first hop"}, {"name": "Received", "value": "second hop"}]
        self.assertEqual(self.publisher().publish(data)["state"], "published")

    def test_time_title_and_body_bounds_fail_before_storage(self):
        p = self.publisher()
        for patch in ({"internalDate": str(int((NOW + dt.timedelta(hours=1)).timestamp() * 1000))},
                      {"payload": {"mimeType": "text/plain", "body": {"data": "%%%"}}},
                      {"payload": {}, "body": "x" * 300001}):
            with self.assertRaises(Rejected):
                p.publish(self.source(**patch))
        data = self.source()
        data["message"]["headers"]["Subject"] = "Unclassified correspondence"
        with self.assertRaisesRegex(Rejected, "report_title_not_classified"):
            p.publish(data)
        self.assertFalse(p.root.exists())

    def test_two_installations_have_distinct_keys_and_store_bindings(self):
        a = self.publisher()
        first = a.publish(self.source())
        b = self.publisher(installation_id="office-b", root=self.parent / "second", account="second@example.test", allowed_senders=["second@example.test"])
        data = self.source()
        data["message"]["headers"].update({"To": "second@example.test", "From": "second@example.test"})
        second = b.publish(data)
        self.assertNotEqual(first["id"], second["id"])
        b.root = a.root
        with self.assertRaisesRegex(Rejected, "report_store_scope_mismatch"):
            b.publish(data)

    def test_unbound_existing_archive_requires_explicit_migration(self):
        root = self.parent / "legacy"
        root.mkdir(mode=0o700)
        (root / ("a" * 32 + ".json")).write_text("{}")
        with self.assertRaisesRegex(Rejected, "unbound_report_store_requires_migration"):
            self.publisher(root=root).publish(self.source())

    def test_symlink_root_and_original_file_are_never_followed(self):
        real = self.parent / "real"
        real.mkdir(mode=0o700)
        link = self.parent / "linked"
        link.symlink_to(real, target_is_directory=True)
        with self.assertRaises(Rejected):
            self.publisher(root=link)
        p = self.publisher()
        receipt = p.publish(self.source())
        target = p.root / (receipt["id"] + ".json")
        target.unlink()
        outside = self.parent / "untouched"
        outside.write_text("private unrelated file")
        target.symlink_to(outside)
        with self.assertRaisesRegex(Rejected, "report_store_symlink_refused"):
            p.publish(self.source())
        self.assertEqual(outside.read_text(), "private unrelated file")


if __name__ == "__main__":
    unittest.main()
