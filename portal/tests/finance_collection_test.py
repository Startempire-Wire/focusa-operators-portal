from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'server'))
from finance_collection import ObservationBlocked, collect_observation, crimson_document, novo_readiness


class CollectorTests(unittest.TestCase):
    scope = dict(actor_ref='reader', session_id='owned')
    ready = dict(scope, url='https://bank.example/', lease_state='AWAITING_AUTH',
                 auth_challenge={'class': 'credential_form'})
    evidence = dict(account_ref='account', session_id='owned', authenticated=True,
                    observed_at='2027-01-01T00:00:00Z', available_elements=['Available balance: $0.00'])

    def check(self, inspect):
        self.t = 0
        def wait(seconds):
            self.t += seconds
        return novo_readiness(inspect, actor='reader', session='owned', timeout=1,
                              initial_origin=lambda u: u == self.ready['url'], clock=lambda: self.t, pause=wait)

    def collect(self, provider='novo', *, change=None, view=None, allowed=lambda _: True):
        scope = dict(installationId='office', businessId='store', actor='reader', revision='v1',
                     provider=provider, accountRef='account', currency='USD')
        active = dict(self.scope, lease_state='ACTIVE', url=self.ready['url'], authenticated=True, account_ref='account')
        evidence = dict(self.evidence, scope=dict(scope), available_usd='123.45', freshness='fresh', coverage='fresh',
                        balanceKind='available', proofRef='signed-in-observation', verifiedAt=self.evidence['observed_at'])
        return collect_observation(scope, session='owned', inspect_session=lambda *_: view or active,
                                   authorized=allowed, initial_origin=lambda url: url == active['url'],
                                   capture=lambda session: {**evidence, **(change or {})})

    def test_collect_existing_signed_in_sessions_only(self):
        self.assertEqual(self.collect()['document']['sources']['Novo']['available_usd'], '123.45')
        self.assertEqual(self.collect('crimson')['document']['balance_usd'], '0.00')
        with self.assertRaisesRegex(ObservationBlocked, 'login_blocked'):
            self.collect(view=self.ready)
        with self.assertRaisesRegex(ObservationBlocked, 'binding_mismatch'):
            self.collect(change={'scope': {}})
        with self.assertRaisesRegex(ObservationBlocked, 'partial'):
            self.collect(change={'coverage': 'stale'})
        with self.assertRaisesRegex(ObservationBlocked, 'invalid_time'):
            self.collect(change={'observed_at': None})
        checks = iter([True, True, False])
        with self.assertRaisesRegex(ObservationBlocked, 'revoked'):
            self.collect(allowed=lambda _: next(checks))

    def test_blank_before_credential_form(self):
        views = iter([dict(self.scope, url='about:blank', lease_state='ACTIVE'), self.ready])
        self.assertEqual(self.check(lambda *_: next(views)), 'credential_form')
        self.assertEqual(self.t, 0.25)

    def test_stop_on_challenge_or_mismatch(self):
        for changes, reason in [({'actor_ref': 'other'}, 'binding_mismatch'),
                                ({'session_id': 'other'}, 'binding_mismatch'),
                                ({'url': 'https://other.example/'}, 'unexpected_navigation'),
                                ({'auth_challenge': {'class': 'otp_input'}}, 'owner_verification_required')]:
            with self.assertRaisesRegex(ObservationBlocked, reason):
                self.check(lambda *_: {**self.ready, **changes})
            self.assertEqual(self.t, 0)

    def test_readiness_deadline(self):
        with self.assertRaisesRegex(ObservationBlocked, 'timeout'):
            self.check(lambda *_: dict(self.scope, lease_state='ACTIVE'))
        self.assertEqual(self.t, 1)

    def parse(self, **change):
        return crimson_document({**self.evidence, **change}, account='account', session='owned')

    def test_explicit_available_balance_and_original_time(self):
        self.assertEqual(self.parse(), dict(status='ok', observed_at=self.evidence['observed_at'], balance_usd='0.00'))
        self.assertEqual(self.parse(available_elements=['Available Balance\n$1,234.56'])['balance_usd'], '1234.56')

    def test_reject_other_amounts_ambiguous_or_blocked(self):
        for text in ['Payout $40.00', 'Balance $12.25', 'Available balance: $12.255',
                     'Earnings summary $42.00', 'Available balance: $2.00 Total $10.00']:
            with self.assertRaises(ObservationBlocked):
                self.parse(available_elements=[text])
        for change in [dict(authenticated=False), dict(account_ref='other'), dict(session_id='other'),
                       dict(observed_at=None, computed_at=self.evidence['observed_at']),
                       dict(available_elements=self.evidence['available_elements'] * 2)]:
            with self.assertRaises(ObservationBlocked):
                self.parse(**change)


if __name__ == '__main__':
    unittest.main()
