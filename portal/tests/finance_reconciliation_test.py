import hashlib
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'server'))
from finance_reconciliation import HEADER, ledger_projection, verify_novo_export
from finance_sheet_plan import MasterPlan, sync_master


class FinanceReconciliationTest(unittest.TestCase):
    destination = ('office', 'store', 'account', 'book', 'tab')
    record = dict(date='01-02-2026', amount=-5.35, description='Example', direction='out',
                  category='Review', method='manual', rule=None, source_file='example.csv', account='account')
    data = b'Date,Description,Amount\n1-2-2026,Example,-5.35\n1-2-2026,Example,-5.35\n'

    def sync(self, **overrides):
        def read(destination):
            return dict(destination=destination, values=self.before, revision=str(len(self.before)),
                        complete=True, grid_rows=len(self.before))
        params = dict(destination=self.destination, records=[self.record] * 2, export=self.data,
                      evidence=self.metadata, read=read, permitted=lambda *_: True, backup=lambda _: True)
        return sync_master(**{**params, **overrides})

    def test_delivery_timeout_readback_and_zero_replay(self):
        calls = []
        def append(plan, input_mode):
            calls.append(input_mode)
            self.assertEqual(plan.start_row, 4)
            self.before.extend(plan.additions)
            raise TimeoutError('response lost')
        self.assertEqual(self.sync()['state'], 'planned')
        self.assertEqual(self.sync(append_if_unchanged=append)['state'], 'verified')
        self.assertEqual(self.sync(append_if_unchanged=append)['state'], 'matched')
        self.assertEqual(calls, ['RAW'])

    def test_never_send_without_backup_grant_and_stable_revision(self):
        def denied(*args, **kwargs):
            self.fail('unexpected receiver call')
        with self.assertRaises(PermissionError):
            self.sync(permitted=lambda d, op: op == 'read', append_if_unchanged=denied)
        with self.assertRaisesRegex(ValueError, 'backup'):
            self.sync(backup=lambda _: False, append_if_unchanged=denied)
        def changed(_):
            self.before[0] = ['independent change']
            return True
        with self.assertRaisesRegex(ValueError, 'changed'):
            self.sync(backup=changed, append_if_unchanged=denied)

    def test_receiver_acknowledgment_without_readback_is_not_delivery(self):
        with self.assertRaisesRegex(ValueError, 'Unconfirmed'):
            self.sync(append_if_unchanged=lambda *a, **k: True)

    def setUp(self):
        self.rows = ledger_projection([self.record, self.record], 'account')
        self.metadata = dict(rows=2, bytes=len(self.data), sha256=hashlib.sha256(self.data).hexdigest())
        self.before = [[], HEADER, self.rows[0]]
        self.plan = MasterPlan.build(self.rows, self.before, 3, 'r1', destination=self.destination)

    def test_preserves_repeats_and_replays(self):
        result = verify_novo_export(self.data, self.metadata, self.rows)
        self.assertEqual(result, {'rows': 2, 'repeated_occurrences': 1})
        self.assertEqual(self.plan.start_row, 4)
        self.assertEqual(self.plan.audit.additional_grid_rows_required, 1)
        self.assertEqual(len(self.plan.additions), 1)
        self.assertIsInstance(self.plan.additions[0][0], int)
        after = self.before + list(self.plan.additions)
        self.plan.verify(self.rows, after, 4, destination=self.destination)
        self.assertEqual(MasterPlan.build(self.rows, after, 4, 'r2', destination=self.destination).additions, ())

    def test_partial_or_altered_export(self):
        for meta in [{'bytes': 0}, {'rows': 1}, {'sha256': 'wrong'}]:
            with self.assertRaises(ValueError):
                verify_novo_export(self.data, {**self.metadata, **meta}, self.rows)
        with self.assertRaises(ValueError):
            verify_novo_export(self.data, self.metadata, self.rows[:1])

    def test_rejects_foreign_or_malformed_ledger(self):
        for changes in [{'account': 'wrong'}, {'amount': -0.001}, {'amount': 1}, {'date': '02-30-2026'}]:
            with self.assertRaises(ValueError):
                ledger_projection([{**self.record, **changes}], 'account')

    def test_foreign_destination_and_changed_revision(self):
        self.plan.check_current(destination=self.destination, revision='r1')
        with self.assertRaises(ValueError):
            self.plan.check_current(destination=self.destination, revision='r2')
        with self.assertRaises(ValueError):
            self.plan.check_current(destination=('other', *self.destination[1:]), revision='r1')
        with self.assertRaises(ValueError):
            self.plan.verify(self.rows, self.before, 3, destination=self.destination)

    def test_independent_edits_and_ambiguous_headers_block(self):
        edited = list(self.rows[0]); edited[4] = 'Independent edit'
        for values in [[HEADER, edited], [HEADER, HEADER], [self.rows[0]], [HEADER, []]]:
            with self.assertRaises(ValueError):
                MasterPlan.build(self.rows, values, 4, 'r1', destination=self.destination)


if __name__ == '__main__':
    unittest.main()
