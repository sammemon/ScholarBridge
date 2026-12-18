# Verification

The first V2 milestone adds provider-independent approval checks, API error serialization and request IDs, academic completeness, and malformed mentor preference cases. Run `npm test` and `npm run typecheck` from the root. The browser fixtures are `scripts/admin-browser-check.mjs`, `scripts/check-mobile-admin.mjs`, and `scripts/check-eligibility-preview.mjs`. The last checks scholarship comparison and that a what-if scenario restores the original answers without saving hypothetical actions.

Vitest runs Supertest HTTP boundary checks, deterministic matching checks, and SQL tests in PGlite. The SQL harness creates minimal auth and storage schemas, changes the PostgreSQL role and subject, then executes the project migrations. This verifies SQL policy behavior locally. Hosted Auth, Storage upload enforcement, Realtime subscriptions, SMTP, EAS signing, Android and iOS runtime behavior require integration testing.

For the device pilot, register separate student and mentor accounts, confirm email, save a partial profile and restart. Verify that signing in as the second user hides the first draft. Upload a private award letter and review it from a separately provisioned administrator account. Open availability, rank mentors, request a case, accept it, and send a message from both devices. Test a third unrelated account. Record each result and the tested app commit.
