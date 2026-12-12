# Product and compatibility versioning

Canonical product identity is Focusa Operators Portal. Current development version is 0.2.0-dev.1; the initial v0.1.0-dev.1 tag remains immutable. Root package.json and version.json, app/package.json and app/package-lock.json must agree; tests enforce consistency. Setup kit receipts use this product version. Schema/API versions remain separate from the product version.

Use SemVer for reviewed source releases: a pre-1.0 development version is not a production-readiness claim. Record source/API changes, migrations, rollback behavior and real acceptance in CHANGELOG.md. Incompatible protected state/schema changes need explicit migrations and isolated original-state tests, never a copied customer's database.

Source-origin.json records the exact pinned predecessor source commit, original file hashes, extracted hashes and transformations. Keep it updated when importing reviewed generic improvements; never import source history, customer-specific adapters, settings, reports, guides, credentials or deployment bindings. Subsequent independent commits and release tags belong to this repository. Reviewed source commits and immutable version tags track product development; customer deployment remains separate.

Do not describe a build, source test, CLI receipt or prepared archive as a customer deployment, complete workflow, actual browser acceptance or restore proof. No installation/distribution ZIP is produced by this source release.

The 0.2.0-dev.1 source baseline adds named OO owners and restores complete generic runtime/frontend coverage. Earlier tags stay immutable. The observed deployment is a comparison source, not automatically the installed version of this refactor.
