# PR Pass 2027 — release gate and legacy containment

Status: development / isolated staging; do not merge or enable personal validation yet.

## Verified
- Closed public catalog and validation switches.
- Synthetic merchant SQL regression passed: PIN, lockout, eight-hour session, 30/hour, 100/24h, global login budget, merchant isolation, pause, retirement, logout, expiry.
- Synthetic disclosure SQL regression passed before the subsequent consent-management migration: missing/duplicate document, adult permission, disabled card, expired membership, revocation, guardian permission.
- Consent-management migration and admin gateway installed; end-to-end regression after this migration remains unverified (connection blocked the test).
- Independent admin access table is empty; no real merchant, session, consent or lookup fixture persists after rollback.
- No production PR Pass migration has been applied.
- Existing staging profile privilege guard also rejects self-modification of protected role, identity and document fields. The independent PR Pass admin grant remains necessary as defense in depth.

## Legacy PR Card
The legacy project contains members and benefits tables with RLS disabled and anon SELECT/UPDATE privileges. The benefits table has an existing public SELECT policy, while members has no policy. No public views or deployed Edge Functions referencing these tables were identified by the inventory. This does not establish that external browser clients are absent.

Before changing live permissions:
1. Identify the original PR Card frontend repository/domain and all active direct Data API clients; verify the exact methods and scopes used.
2. Preserve a restricted rollback point and test a read-only server adapter with synthetic data in an isolated copy.
3. Migrate merchant/member access to authenticated server endpoints. Publish only reviewed benefit fields; never proxy full members rows or legacy PINs.
4. Confirm old user journeys against the replacement and restrict members direct anon/authenticated access, then restrict benefit writes and enforce the reviewed public projection. Test access denials, old portal functionality and rollback.
5. Consider the exposed legacy credentials and student data a security incident requiring owner review and appropriate credential rotation and privacy response.

Do not treat a general image consent as commercial disclosure permission. Enrollment must be based on verified evidence, with guardian verification for minors. No real grant may be seeded by guessing.

## Still blocking release
- Verify and enroll a genuine administrator in staging; complete authenticated API/browser tests, including concurrent lookup limits.
- Verify official card artwork bytes and QR safety. Do not publish unreviewed artwork.
- Private approved profile photo delivery with separate permission and revocation.
- Complete legacy remediation and privacy review.
- Browser QA on mobile and desktop; verify logout, 45-second clearing and no persistent data.
- Production migrations, build, and rollback after review; catalog and validation switches remain closed until each applicable gate passes.
