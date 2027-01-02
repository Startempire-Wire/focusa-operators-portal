"""Read-only comparison of a bound account's ledger projection and Sheets values."""
import csv
import hashlib
import io
from collections import Counter
from dataclasses import dataclass
from decimal import Decimal
from datetime import date, datetime, timedelta
import re

HEADER = ('Date', 'Description', 'Amount', 'Direction', 'Category', 'Rule method', 'Rule', 'Source file')
MONEY = re.compile(r'-?\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?')


def bank_day(value):
    """Novo US calendar date, or Google Sheets' integer date serial."""
    if type(value) is int and 1 <= value <= 2958465:
        return date(1899, 12, 30) + timedelta(days=value)
    if isinstance(value, str) and re.fullmatch(r'\d{1,2}-\d{1,2}-\d{4}', value):
        return datetime.strptime(value, '%m-%d-%Y').date()
    raise ValueError('Unrecognized bank date')


def money(raw):
    if not MONEY.fullmatch(str(raw)):
        raise ValueError('Invalid money')
    return Decimal(str(raw).replace(',', '').replace('$', ''))


def normalize(row):
    if len(row) != len(HEADER):
        raise ValueError('Wrong column count')
    date, description, raw, direction, category, method, rule, source = row
    date = bank_day(date)
    if not all(isinstance(x, str) and x.strip() for x in (description, category, method, source)):
        raise ValueError('Incomplete source row')
    if not isinstance(rule, str):
        raise ValueError('Invalid rule')
    amount = money(raw)
    if direction != ('in' if amount > 0 else 'out'):
        raise ValueError('Direction mismatch')
    return date, description, amount, direction, category, method, rule, source


def ledger_projection(records, account):
    """The host must select one authorized account before accessing this ledger."""
    if not isinstance(account, str) or not account.strip():
        raise ValueError('Missing account')
    rows = []
    for r in records:
        if r.get('account') != account:
            raise ValueError('Ledger account mismatch')
        row = (r['date'], r['description'], r['amount'], r['direction'], r['category'],
               r['method'], r.get('rule') if r.get('rule') is not None else '', r['source_file'])
        normalize(row)
        rows.append(row)
    if not rows:
        raise ValueError('No authoritative ledger')
    return tuple(rows)


def verify_novo_export(data, evidence, ledger):
    """Compare a single complete export to its exact ledger window. Never infer a merge."""
    if not isinstance(data, bytes) or not 0 < len(data) <= 32 * 1024 * 1024 or (
        evidence.get('bytes') != len(data) or evidence.get('sha256') != hashlib.sha256(data).hexdigest()
    ):
        raise ValueError('Unverified export bytes')
    reader = csv.DictReader(io.StringIO(data.decode('utf-8-sig'), newline=''), strict=True)
    fields = reader.fieldnames or []
    if len(fields) != len(set(fields)) or not {'Date', 'Description', 'Amount'} <= set(fields):
        raise ValueError('Invalid export header')
    bank = Counter()
    for row in reader:
        if None in row or None in row.values() or not row['Description'].strip():
            raise ValueError('Incomplete export record')
        key = (bank_day(row['Date']), ' '.join(row['Description'].split()), money(row['Amount']))
        bank[key] += 1
    if not bank or type(evidence.get('rows')) is not int or sum(bank.values()) != evidence['rows']:
        raise ValueError('Incomplete export coverage')
    expected = Counter(normalize(row)[:3] for row in ledger)
    if bank != expected:
        raise ValueError('Unreconciled ledger window')
    return {'rows': sum(bank.values()), 'repeated_occurrences': sum(bank.values()) - len(bank)}


@dataclass(frozen=True)
class SheetAudit:
    header_row: int
    ledger_rows: int
    sheet_rows: int
    ledger_only: int
    sheet_only: int
    same_day_amount_description_repeats: int
    additional_grid_rows_required: int

    @classmethod
    def compare(cls, ledger_projection, sheet_values, grid_rows):
        # sheet_values must start at A1, not at a configured write offset.
        headers = [i for i, row in enumerate(sheet_values) if tuple(row) == HEADER]
        if type(grid_rows) is not int or len(headers) != 1 or len(sheet_values) > grid_rows:
            raise ValueError('Verify sheet layout and header before comparing')
        header = headers[0] + 1
        ledger = Counter(map(normalize, ledger_projection))
        sheet = Counter(map(normalize, sheet_values[header:]))
        if not ledger:
            raise ValueError('No authoritative ledger')
        count = sum(ledger.values())
        return cls(header, count, sum(sheet.values()), sum((ledger-sheet).values()),
                   sum((sheet-ledger).values()), count-len({k[:3] for k in ledger}),
                   max(0, header+count-grid_rows))
