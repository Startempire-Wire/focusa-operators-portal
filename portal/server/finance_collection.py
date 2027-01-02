"""Read-only native collector boundaries. No HTTP, credentials, persistence or scheduler."""
from datetime import datetime
from time import monotonic, sleep
import re

from finance_reconciliation import money


class ObservationBlocked(Exception):
    """Only fixed reason codes may leave the collector."""


def novo_readiness(inspect_session, *, actor, session, initial_origin, account=None, timeout=8,
                   clock=monotonic, pause=sleep):
    """Inspect only a session already owned by this run. Never submit or retry a login."""
    if (not all(isinstance(x, str) and x.strip() for x in (actor, session)) or
            not callable(initial_origin) or not 0 < timeout <= 30):
        raise ValueError('Invalid readiness binding')
    end = clock() + timeout
    while clock() < end:
        try:
            info = inspect_session(session, end - clock())
        except Exception:
            raise ObservationBlocked('unavailable') from None
        if not isinstance(info, dict) or info.get('actor_ref') != actor or info.get('session_id') != session:
            raise ObservationBlocked('binding_mismatch')
        challenge = info.get('auth_challenge')
        if challenge is None:
            challenge = {}
        if not isinstance(challenge, dict):
            raise ObservationBlocked('unverified')
        kind = challenge.get('class')
        if kind and kind != 'credential_form':
            raise ObservationBlocked('owner_verification_required')
        state, url = info.get('lease_state'), info.get('url')
        blank = url in (None, '', 'about:blank')
        if not blank and initial_origin(url) is not True:
            raise ObservationBlocked('unexpected_navigation')
        if state == 'ACTIVE' and not challenge and not blank and info.get('authenticated') is True:
            if not isinstance(account, str) or not account.strip() or info.get('account_ref') != account:
                raise ObservationBlocked('binding_mismatch')
            if clock() < end:
                return 'authenticated'
            break
        if state == 'AWAITING_AUTH' and kind == 'credential_form' and not blank:
            if clock() < end:
                return 'credential_form'
            break
        if state not in ('ACTIVE', 'AWAITING_AUTH'):
            raise ObservationBlocked('unverified')
        pause(max(0, min(0.25, end - clock())))
    raise ObservationBlocked('timeout')


# Match a single, assigned available-balance element, never all dollar amounts on a page.
_AVAILABLE = re.compile(r'available\s+balance\s*:?\s*(-?\$(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)\.[0-9]{2})', re.I)


def available_amount(elements):
    if not isinstance(elements, list) or len(elements) != 1 or not isinstance(elements[0], str) or len(elements[0]) > 128:
        raise ObservationBlocked('partial')
    match = _AVAILABLE.fullmatch(elements[0].strip())
    if not match:
        raise ObservationBlocked('unverified')
    return str(money(match[1]))


def crimson_document(evidence, *, account, session):
    """The protected browser adapter must authenticate and attest account and capture time."""
    if not all(isinstance(x, str) and x.strip() for x in (account, session)):
        raise ValueError('Invalid observation binding')
    if not isinstance(evidence, dict) or evidence.get('authenticated') is not True:
        raise ObservationBlocked('login_blocked')
    if evidence.get('account_ref') != account or evidence.get('session_id') != session:
        raise ObservationBlocked('binding_mismatch')
    observed = evidence.get('observed_at')
    try:
        at = datetime.fromisoformat(observed)
        if at.utcoffset() is None:
            raise ValueError
    except (TypeError, ValueError):
        raise ObservationBlocked('invalid_time') from None
    return {'status': 'ok', 'balance_usd': available_amount(evidence.get('available_elements')), 'observed_at': observed}


_SCOPE = ('installationId', 'businessId', 'actor', 'revision', 'provider', 'accountRef', 'currency')


def collect_observation(binding, *, session, inspect_session, capture, authorized, initial_origin):
    """Use only an assigned signed-in browser. No implicit login or bank action.

    capture must return independent account and scope attestations, not echoes of browser input.
    The caller owns transport cancellation, session isolation and teardown.
    """
    if (not all(isinstance(binding.get(k), str) and binding[k].strip() for k in _SCOPE)
            or binding['provider'] not in ('novo', 'crimson') or binding['currency'] != 'USD'
            or not isinstance(session, str) or not session.strip()):
        raise ValueError('Invalid collection scope')
    scope = {key: binding[key] for key in _SCOPE}
    if authorized(dict(scope)) is not True:
        raise ObservationBlocked('revoked')
    if scope['provider'] == 'novo':
        ready = novo_readiness(inspect_session, actor=scope['actor'], session=session,
                               account=scope['accountRef'], initial_origin=initial_origin)
        if ready != 'authenticated':
            raise ObservationBlocked('login_blocked')
    if authorized(dict(scope)) is not True:
        raise ObservationBlocked('revoked')
    try:
        evidence = capture(session)
    except Exception:
        raise ObservationBlocked('unavailable') from None
    if authorized(dict(scope)) is not True:
        raise ObservationBlocked('revoked')
    if (not isinstance(evidence, dict) or evidence.get('authenticated') is not True
            or evidence.get('session_id') != session or evidence.get('account_ref') != scope['accountRef']
            or evidence.get('scope') != scope):
        raise ObservationBlocked('binding_mismatch')
    try:
        observed = datetime.fromisoformat(evidence['observed_at'])
        verified = datetime.fromisoformat(evidence['verifiedAt'])
        if observed.utcoffset() is None or verified.utcoffset() is None or verified < observed:
            raise ValueError
    except (KeyError, TypeError, ValueError):
        raise ObservationBlocked('invalid_time') from None
    if (evidence.get('balanceKind') != 'available' or not isinstance(evidence.get('proofRef'), str)
            or not re.fullmatch('[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,79}', evidence['proofRef'])):
        raise ObservationBlocked('unverified')
    if scope['provider'] == 'crimson':
        document = crimson_document(evidence, account=scope['accountRef'], session=session)
    else:
        if evidence.get('freshness') != 'fresh' or evidence.get('coverage') != 'fresh':
            raise ObservationBlocked('partial')
        try:
            amount = str(money(evidence.get('available_usd')))
        except ValueError:
            raise ObservationBlocked('invalid_amount') from None
        document = {'sources': {'Novo': {'available_usd': amount, 'observed_at': evidence.get('observed_at'),
                                        'freshness': 'fresh'}}, 'source_coverage': {'states': {'Novo': 'fresh'}}}
    return {**scope, 'document': document, 'lastAttempt': 'ok', 'balanceKind': 'available',
            'proofRef': evidence.get('proofRef'), 'verifiedAt': evidence.get('verifiedAt')}
