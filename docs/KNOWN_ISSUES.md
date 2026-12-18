# ScholarBridge remaining work

The Supabase database, Express API, and admin dashboard are online. Android builds are development-signed previews. The Gemini screens and API contract passed fixture tests. Live replies on verified accounts are still an acceptance item.

The V2 baseline `npm audit --omit=dev` reported 20 moderate and 7 high entries. High entries include Expo Router and Zod, whose suggested fixes cross major versions, plus transitive toolchain dependencies. Plan a compatibility-tested dependency update before public distribution. The [feature audit](FEATURE_AUDIT.md) tracks additional product and device acceptance gaps.

## 1. Get the FYP pilot working

- [ ] Rotate the Google AI Studio key in Supabase Edge Function Secrets before the pilot.
- [ ] Test live Navigator and Copilot with administrator-approved adult students and mentors in Pakistan. Verify sources, student task saving, and denial for an account awaiting approval.
- [x] Designate and confirm the first administrator.
- [ ] Verify mentor evidence review and approval with a pilot applicant on the hosted backend.
- [ ] Run the end-to-end flow on an Android phone. Cover sign-up and email confirmation, password recovery, restart and account switching, private evidence upload, mentor approval, messaging, assigned tasks, and PDF feedback.
- [ ] Run the FYP pilot and capture results for usability, match relevance, AI usefulness, and failure cases. Update the demo instructions and acceptance record.

## 2. Finish the product workflows

- [x] Add opt-in Android application deadline reminders to the student plan.
- [x] Add source-linked eligibility self-checks for the current HEC Type A and Knowledge Corridor calls.
- [ ] Verify receipt of deadline reminders on a physical Android phone. Continue expanding the catalogue and eligibility checks as new calls are verified.
- [ ] Add mentorship milestones and participant feedback, message pagination and read receipts, blocking, and account deletion requests.
- [ ] Add shared PDF withdrawal and retention controls, clean up incomplete evidence submissions, and verify file contents server-side.
- [ ] Add community reactions, resource search, and administrative account management. Review accessibility and role-specific dashboard navigation on physical devices.
- [ ] Improve AI quota controls and review logging. Evaluate a privacy-preserving evidence review workflow. The Gemini Free integration uses public material and the administrator decides verification.

## 3. Prepare public distribution

- [ ] Set up an owner-controlled Android signing key, test installation and upgrades using that key, and publish after device acceptance.
- [ ] Confirm staffing, support, and restore procedures, and review privacy and release checks before opening enrollment beyond the pilot.
- [ ] Configure and verify signed iOS distribution if it remains in scope for the semester.

