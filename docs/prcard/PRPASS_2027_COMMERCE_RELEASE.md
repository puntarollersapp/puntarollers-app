# PR Pass 2027 — limited production release

Production has the seven foundation migrations applied in one atomic management migration (prpass_2027_closed_production_foundation), followed by the independent login gate. The individual canonical SQL sources are retained here for new environments. Do not replay them against an already migrated production database.

Production-only setup: one existing confirmed platform owner independently enrolled; 15 active existing benefits linked to 15 paused merchants, with generated unusable initial PINs. Rotate each PIN in the owner panel before enabling access. No plaintext credentials are stored or committed. No public offer is approved automatically; no expiry dates are fabricated.

Login and catalog are separate from validation. Personal validation must remain false; disclosure administration is not released. The new admin API requires independently enrolled verified Auth. Stage merchant SQL regression passed with independent login. Full authenticated browser QA and legacy remediation remain pending.

Previous public deployment commit: 4e6e0633f17ccf1c1e147512fa64b9766481003d. Rollback frontend by reverting release PR; disable login/catalog switches if backend rollback is needed, preserve data. Never drop shared tables or modify the legacy system as part of this release.
