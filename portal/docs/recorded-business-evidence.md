# Recorded business-work evidence

`business.portfolio.read` returns `evidence` alongside the scoped portfolio and worker activity.

This is a read projection, not another assignment, authority, decision, or business-outcome ledger.
The server composition supplies an optional `readEvidence({actor, installationId, saveScope})` owner.
Authorization runs before the callback. The returned envelope must match both installation and actor scope.
A failed or malformed optional source becomes unavailable without replacing the existing business records.

## UI meaning

- `contexts`: explicitly bound work contexts, not inferred legal ownership or complete portfolio membership.
- `decisions`: recorded choices or plans with the original `observedAt`, source label, and qualification. `nextStep` is a recorded remaining/verification step. It is not automatically the rationale for the choice.
- `results`: recorded execution checks or reported delivery, not independently verified completed business outcomes.

Unknown envelope/item fields are rejected. Credentials, source paths, arbitrary raw envelopes, and executable HTML are never part of this contract.
Installation sources stay outside the portable product. An installation can bind native scoped work records and approved saved-run archives without creating a new schedule.

The interface may hide genuinely empty unconnected sections, but missing source integration remains unfinished work. Saved plans, execution status, delivery records, and independent business-result verification remain separate.
