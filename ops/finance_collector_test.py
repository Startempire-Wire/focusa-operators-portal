"""Run from repository root: PYTHONPATH=portal/server python3 -B ops/finance_collector_test.py"""
import contextlib
import fcntl
import json
import subprocess
import tempfile
import threading
import time
import unittest
from datetime import datetime, timezone
from pathlib import Path

from finance_collector import Collector, PrivateServer


class CollectorTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.feed = self.root / 'feed'
        self.feed.mkdir(mode=0o700)
        self.grant = self.feed / 'finance-grant.json'
        self.assignment = dict(installationId='test', businessId='business', actor='owner', revision='v1')
        self.providers = ['novo', 'crimson']
        accounts = [dict(provider=p, currency='USD', accountRef=p+'-test', maxAgeSeconds=900,
                         deadlineMs=2500) for p in self.providers]
        self.scopes = {a['provider']: {**self.assignment, **a} for a in accounts}
        self.assignment['accounts'] = accounts
        self.save()
        self.calls = []
        self.change = lambda row: row
        self.collector = Collector(self.feed, self.root, self.assignment, {p:self.factory(p) for p in self.providers})

    def save(self, **changes):
        grant = dict(schema='portal.finance.grant.v1', scope=self.assignment,
                     observe=self.providers, collect=self.providers, expiresAtMs=int(time.time()*1000)+60000)
        self.grant.write_text(json.dumps({**grant, **changes}))
        self.grant.chmod(0o600)

    def factory(self, provider):
        expected = self.scopes[provider]
        bound = {k:v for k,v in expected.items() if k not in ('maxAgeSeconds', 'deadlineMs')}
        suite = self
        url = 'https://' + ('app.novo.co' if provider == 'novo' else 'crimson.doordash.com') + '/'
        @contextlib.contextmanager
        def open_session(deadline, active):
            suite.assertTrue(active() and time.monotonic() < deadline)
            suite.calls.append(provider)
            class Session:
                session = 'fixture'
                def authorized(self, scope):
                    return bound == scope
                def inspect_session(self, session, timeout):
                    return dict(actor_ref='owner', session_id=session, lease_state='ACTIVE', url=url,
                                authenticated=True, account_ref=bound['accountRef'])
                def capture(self, session):
                    t = datetime.now(timezone.utc).isoformat(timespec='microseconds')
                    return suite.change(dict(authenticated=True, session_id=session, account_ref=bound['accountRef'],
                        scope=bound, url=url, observed_at=t, verifiedAt=t, proofRef=provider+str(len(suite.calls)),
                        balanceKind='available', freshness='fresh', coverage='fresh', available_usd='0.00',
                        available_elements=['Available balance: $1.23']))
            yield Session()
        return open_session

    def request(self, ref, disconnected=lambda:False, **changes):
        data = dict(schema='portal.finance.collect.v1', requestId=ref, scope=self.scopes['crimson'], trigger='manual')
        return self.collector.handle({**data, **changes}, disconnected)['observation']['lastAttempt']

    def test_permissions_scope_and_fencing(self):
        for change in [dict(trigger='scheduled'), dict(scope={**self.scopes['crimson'], 'revision':'wrong'}), dict(extra=True)]:
            with self.assertRaises(ValueError):
                self.request('denied', **change)
        for change in [dict(collect=[]), dict(observe=[]), dict(expiresAtMs=1), dict(scope={})]:
            self.save(**change)
            self.assertEqual(self.request('denied'), 'revoked')
        self.save()
        self.grant.chmod(0o644)
        self.assertEqual(self.request('denied'), 'revoked')
        self.save()
        self.assertEqual(self.request('cancelled', lambda:True), 'revoked')
        with (self.root / 'crimson.read.lock').open('a') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            self.assertEqual(self.request('busy'), 'unavailable')
        self.assertEqual(self.calls, [])
        self.change = lambda row: {**row, 'url':'https://other.example/'}
        self.assertEqual(self.request('foreign'), 'unavailable')
        self.change = lambda row: {**row, 'account_ref':'foreign'}
        self.assertEqual(self.request('account'), 'unavailable')
        self.change = lambda row: {**row, 'observed_at':'2000-01-01T00:00:00Z'}
        self.assertEqual(self.request('old'), 'stale')
        cancelled = threading.Event()
        self.change = lambda row: cancelled.set() or row
        self.assertEqual(self.request('abort', cancelled.is_set), 'revoked')
        self.change = lambda row: self.save(collect=[]) or row
        self.assertEqual(self.request('midflight'), 'revoked')
        self.save()
        self.assertEqual(self.request('midflight'), 'unavailable')
        self.assertEqual(len(self.calls), 5)

    def test_assigned_session_read_only_and_stale_dashboard(self):
        from finance_sessions import session_factory
        for provider, scope in self.scopes.items():
            with self.subTest(provider=provider):
                path = self.root / (provider + '.json')
                config = dict(session='fixture', port=1234, createdAt='start', accountLabel='Assigned checking',
                              selectors=dict(account='#account', balance='#available', asOf='#timestamp'),
                              binding={k:v for k,v in scope.items() if k not in ('maxAgeSeconds', 'deadlineMs')})
                path.write_text(json.dumps(config))
                path.chmod(0o600)
                dashboard = dict(id='fixture', actor_ref='owner', created_at='start', lease_state='ACTIVE', nav_count=1,
                                 url='https://' + ('app.novo.co' if provider=='novo' else 'crimson.doordash.com') + '/')
                fields = {'#account':'Assigned checking','#available':'Available balance: $0.00'}
                def request(port, session, selector, remaining):
                    self.assertEqual((port, session), (1234,'fixture'))
                    self.assertGreater(remaining, 0)
                    if selector is None:
                        return dashboard
                    fields.setdefault('#timestamp', datetime.now(timezone.utc).isoformat())
                    return dict(selector=selector, text=fields[selector])
                self.collector.transports[provider] = session_factory(path, request)
                self.assertEqual(self.request('live-fixture', scope=scope), 'ok')
                self.assertEqual(self.request('stale-dashboard', scope=scope), 'stale')
                fields['#account'] = 'Different account'
                self.assertNotEqual(self.request('wrong-account', scope=scope), 'ok')
                fields['#account'] = 'Assigned checking'
                dashboard['auth_challenge'] = {'class':'credential_form'}
                self.assertNotEqual(self.request('blocked', scope=scope), 'ok')
                dashboard.pop('auth_challenge')
                dashboard['actor_ref'] = 'other'
                self.assertNotEqual(self.request('wrong-actor', scope=scope), 'ok')
                dashboard['actor_ref'] = 'owner'
                dashboard['url'] = 'https://other.example/'
                self.assertNotEqual(self.request('wrong-origin', scope=scope), 'ok')
                path.unlink()
                self.assertEqual(self.request('missing', scope=scope), 'unavailable')

    def test_real_node_client_and_restart(self):
        pause = self.root / '.novo_login_pause'
        pause.touch()
        with PrivateServer(self.collector) as server:
            with self.assertRaises(OSError):
                PrivateServer(self.collector)
            thread = threading.Thread(target=server.serve_forever, args=(0.02,))
            thread.start()
            try:
                subprocess.run(['node','--input-type=module','-',str(self.root)], input=NODE,
                               text=True, timeout=10, check=True)
            finally:
                server.shutdown()
                thread.join()
        self.assertEqual(self.calls[0], 'crimson')
        self.assertCountEqual(self.calls[1:], ['novo','crimson'])
        self.assertFalse((self.feed / 'finance.sock').exists())
        reopened = Collector(self.feed, self.root, self.assignment, {'crimson':self.factory('crimson')})
        self.collector = reopened
        self.assertEqual(self.request('second'), 'revoked')
        self.save()  # restore fixture access so replay protection is independently exercised
        self.assertEqual(self.request('second'), 'unavailable')
        self.assertEqual(len(self.calls),3)


NODE = '''
import {financeOptions} from './ops/finance.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,unlinkSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir=process.argv[2], grant=dir+'/feed/finance-grant.json';
const {scope}=JSON.parse(readFileSync(grant));
const manifest={installationId:'test',access:{ownerActors:['owner'], viewerActors:[]}};
const db=new DatabaseSync(':memory:');
const board=financeOptions(dir, manifest, scope, {}).financeFactory({db,installationId:'test'});
assert.equal((await board.position()).bank_cash,null);
assert.deepEqual((await board.refresh('first')).map(x=>x.state),['login_pause','fresh']);
assert.equal((await board.position()).bank_cash,null);
unlinkSync(dir+'/.novo_login_pause'); // fixture only
assert.deepEqual((await board.refresh('second')).map(x=>x.state),['fresh','fresh']);
const position=await board.position({obligationsCents:200});
assert.equal(position.bank_cash,'1.23');assert.equal(position.shortfall,'0.77');
assert.deepEqual((await board.refresh('second')).map(x=>x.state),['duplicate','duplicate']);
unlinkSync(grant);
assert.equal((await board.position()).bank_cash,null);
db.close();
'''

if __name__ == '__main__':
    unittest.main()
