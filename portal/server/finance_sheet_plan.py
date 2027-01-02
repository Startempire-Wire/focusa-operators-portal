"""Reconciliation and guarded delivery for one explicitly assigned master tab."""
from collections import Counter
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from finance_reconciliation import SheetAudit, ledger_projection, normalize, verify_novo_export


def _destination(value):
    if not isinstance(value, tuple) or len(value) != 5 or not all(
        isinstance(ref, str) and ref.strip() for ref in value
    ):
        raise ValueError('Missing destination binding')


@dataclass(frozen=True)
class MasterPlan:
    destination: tuple
    revision: str
    audit: SheetAudit
    start_row: int
    additions: tuple

    @classmethod
    def build(cls, ledger, values, grid_rows, revision, *, destination):
        # Protected installation, business, account, spreadsheet and tab IDs; never labels.
        _destination(destination)
        if not isinstance(revision, str) or not revision.strip():
            raise ValueError('Missing Drive revision')
        rows = [tuple(r) for r in ledger]
        audit = SheetAudit.compare(rows, values, grid_rows)
        if audit.sheet_only:
            raise ValueError('Sheet contains edits or unexpected rows; reconcile before writing')
        consumed = Counter(map(normalize, values[audit.header_row:]))
        additions = []
        for row in rows:
            record = normalize(row)
            if consumed[record]:
                consumed[record] -= 1
                continue
            day, description, amount, *rest = record
            if not (date(1900, 1, 1) <= day <= date.max) or abs(amount) >= Decimal('1000000000000'):
                raise ValueError('Outside supported Sheets range')
            additions.append(((day - date(1899, 12, 30)).days, description, float(amount), *rest))
        if len(additions) != audit.ledger_only:
            raise ValueError('Unstable input')
        return cls(destination, revision, audit, audit.header_row + audit.sheet_rows + 1, tuple(additions))

    def check_current(self, *, destination, revision):
        if destination != self.destination or revision != self.revision:
            raise ValueError('Destination or revision changed; re-read before planning')

    def verify(self, ledger, values, grid_rows, *, destination):
        if destination != self.destination:
            raise ValueError('Foreign destination')
        result = SheetAudit.compare(ledger, values, grid_rows)
        if result.header_row != self.audit.header_row or result.ledger_only or result.sheet_only:
            raise ValueError('Readback mismatch')
        return result


def sync_master(*, destination, records, export, evidence, read, permitted, backup=None, append_if_unchanged=None):
    """A protected host supplies the bound receiver and a conditional, never blind, append.

    No writer is the default. A timeout after admission is uncertain: always re-read
    before considering another write, never retry an append in this invocation.
    """
    def require(operation):
        if permitted(destination, operation) is not True:
            raise PermissionError('Destination grant unavailable')

    def snapshot():
        require('read')
        view = read(destination)
        if view.get('destination') != destination or view.get('complete') is not True:
            raise ValueError('Missing complete destination snapshot')
        return {**view, 'values': tuple(tuple(row) for row in view['values'])}

    _destination(destination)
    require('read')
    ledger = ledger_projection(records, destination[2])
    verify_novo_export(export, evidence, ledger)
    original = snapshot()
    plan = MasterPlan.build(ledger, original['values'], original['grid_rows'], original['revision'], destination=destination)
    if not plan.additions or append_if_unchanged is None:
        return {'state': 'planned' if plan.additions else 'matched', 'remaining': len(plan.additions),
                'revision': plan.revision}
    require('append')
    if not callable(backup) or backup(original) is not True:
        raise ValueError('Verified backup required')
    current = snapshot()
    plan.check_current(destination=current['destination'], revision=current['revision'])
    if current['values'] != original['values'] or current['grid_rows'] != original['grid_rows']:
        raise ValueError('Destination changed')
    require('append')
    try:
        accepted = append_if_unchanged(plan, input_mode='RAW')
    except TimeoutError:
        accepted = None
    if accepted is False:
        raise ValueError('Receiver refused conditional append')
    after = snapshot()
    if not isinstance(after.get('revision'), str) or not after['revision'].strip() or after['revision'] == plan.revision:
        raise ValueError('Unconfirmed append; re-read before retry')
    if after['values'][:len(original['values'])] != original['values']:
        raise ValueError('Existing destination rows changed')
    plan.verify(ledger, after['values'], after['grid_rows'], destination=destination)
    return {'state': 'verified', 'remaining': 0, 'revision': after['revision']}
