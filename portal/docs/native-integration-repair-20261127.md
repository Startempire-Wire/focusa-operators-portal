# Native integration repair — source checkpoint

This implements existing unmet requirements, not a new product milestone.

## Requirement / owner / source evidence

- Native predictions must render, not disappear into a service count. Canonical owner: Focusa. Official stable v0.9.212 `crates/focusa-core/src/prediction_authority.rs` defines PredictionCommitment, InformationSetRef and ConfidenceDimensions. Projection preserves distinct confidence values, original commitment time, evidence/receipt and information-set version; never invents prediction version, check date or outcome.
- Learning and accuracy are not owner usefulness. Same explicit root/continuity CLI now invokes the native read-only `learning.retrieve` and `calibration.report` operations. Original learning status and review/expiry references remain qualified; retained status alone is not applicability approval. Evaluation scores retain their scoring policy and are not merged into invented accuracy.
- Archives must inform Looking Ahead. Reuse the existing actor/installation-scoped saved-report reader, verify exact body SHA-256, retain original dates, newest-versus-earlier distinction and historical source state. Present a new dated archive assessment and next partner check independently of missing numeric financial input. This first bounded deterministic assessment does not claim semantic reconciliation of all report matters or issuance of a native forecast.

## Source changes

The archive reader is injected, never discovered from an ambient path. The portable service passes its existing scoped report owner into the runtime; current installation mounting remains a separate integration step. Same predictions.read API/CLI/browser operation returns these projections. Native records are not inserted into the local forecast ledger. No canonical native prediction, learning promotion, project binding, role, credential, schedule or business action was changed.

## Acceptance still open

Source-only checkpoint. No deployed/rendered acceptance claim. Current portal runtime must wire its existing scoped report reader before production archive data can appear; no new source grant is required. Actual UIAI phone/desktop proof remains outstanding. Native stream was empty in prior bounded audit; source projection does not create records. Full source-grounded planning synthesis, subsequent-outcome/contradiction reconciliation and actual scoped native issuance/admission remain open. EPWA evidence is a separate isolated implementation workstream.

## Tests / rollback

Focused regression covers native DTO validation, unsupported shapes, original field custody, empty versus unevaluated states, revoked learning, scoring-policy separation, actor/installation/hash denial and trusted explicit CLI commands. Preserve installation release pointers and source baseline for rollback when the later deployment is verified; this source checkpoint modifies no service or production configuration.
