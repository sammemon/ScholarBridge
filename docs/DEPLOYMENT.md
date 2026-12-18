# Deployment

The V2 enhancement branch uses the existing Android preview workflow and an APK artifact tied to its GitHub Actions run. The hosted API and admin site continue to serve the deployed revision until the branch is reviewed and released. To roll back a later API deployment, repackage and deploy the last verified commit with the same server-side secrets. The first V2 milestone adds no schema migration.

## Connect a hosted Supabase project

Use a dedicated project and apply the SQL files in `supabase/migrations` in filename order. Enable email confirmation and configure sender details and return links before real registrations. Verify that the student and mentor evidence buckets remain private and that only assigned roles can read or decide review submissions.

Set `SCHOLARBRIDGE_SUPABASE_URL` and `SCHOLARBRIDGE_SUPABASE_PUBLIC_KEY` in the local shell, then run `node scripts/configure-supabase.mjs`. It writes the project URL and public client key to ignored environment files for the API, admin dashboard, and mobile app. It preserves unrelated settings and refuses service keys. Restart running development processes after editing environment files.

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as GitHub Actions variables for a connected Android preview. Mobile profile loading and onboarding use Supabase regardless of API availability. Set `EXPO_PUBLIC_API_URL` to the live Express URL for the AI features. Set backend AI credentials only in the API host’s secret store.

## Express on Supabase Edge Functions

The connected project's API base URL is `https://oolasmtbyljpkcdcmxkh.supabase.co/functions/v1/scholarbridge-api`. Run `node scripts/package-edge-api.mjs` from the repo root to prepare the four deployment files. The package reuses the Express application and the npm lockfile. Deploy the files as the `scholarbridge-api` Edge Function with `index.ts` as the entrypoint and `deno.json` as the import map. Express verifies the user token on all `/v1` routes and uses that token for database access. Supabase supplies the project URL and legacy public key to the function.

Store `AI_PROVIDER`, `AI_MODEL`, and `AI_API_KEY` in Supabase Edge Function secrets. If a custom OpenAI-compatible provider requires an API base URL, also set `AI_BASE_URL`. Verify `GET /health`, `GET /ready`, and a real signed-in AI request before distributing a build with AI enabled.

### Gemini Free pilot

The Edge Function defaults to Gemini 3.5 Flash-Lite. Set `AI_API_KEY` in Supabase Edge Function Secrets using a Google AI Studio Free project with billing disabled. The API checks email confirmation and the account's current administrator approval for every Gemini request. The app asks the member to confirm they are at least 18 and currently in Pakistan. Requests use built-in topics and published scholarship records. Private evidence, academic profiles and messages stay in ScholarBridge. The [Gemini API terms](https://aistudio.google.com/docs/terms) describe free-tier data use and access restrictions.

Test Navigator and Copilot by signing in as a verified student and verified mentor in the current Android build. Check that Navigator returns tasks the student can save, Copilot returns guidance without tasks, and an unapproved account cannot call Gemini.

## Free-plan availability checks

The **Check hosted ScholarBridge backend** GitHub workflow verifies PostgreSQL through the Data API, Supabase Auth settings, and Express health three times daily. It uses the same publishable key as the mobile app and reads no member data. Re-run it from GitHub Actions to verify the live environment before a demo.

Supabase Cron independently checks that the database contains a published scholarship three times daily. To enable it in another hosted project, apply the database migrations and run `supabase/operations/schedule-catalogue-check.sql` as the database administrator. Check the job history in Supabase **Integrations → Cron**.

Supabase Free can pause a project after a week of low database activity. These jobs add checks and database activity, and the free plan can still pause. GitHub can disable scheduled workflows in an inactive public repository after 60 days. Supabase Cron only runs while the database is available. If the project pauses, use **Resume project** in the Supabase dashboard, then verify both schedules. See the [Supabase pause policy](https://supabase.com/docs/guides/platform/free-project-pausing) and [GitHub scheduling limits](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## Administrator dashboard

The dashboard runs at [ScholarBridge Administration](https://sammemon.github.io/ScholarBridge/). The GitHub Pages workflow uses only published client settings. Supabase Auth and row-level policies restrict the review queues, evidence and moderation actions to accounts with the administrator role. Ask the project owner to designate an existing confirmed ScholarBridge account before provisioning the first administrator. The same checkout can still be built for Vercel using `vercel.json`.

For a provisioned reviewer account, send the reviewer the dashboard URL with `?setup=activation` appended. They enter the signup code from their mailbox and choose a password. The project owner grants the administrator role after email confirmation. **Forgot password** uses a separate email recovery code. Supabase enforces the database role for reviewer access.

On Android, assigned reviewers can open **Get started → Administrator sign in** and use the same email and password. The native dashboard includes student and mentor reviews, community reports, the mentor audit trail, and the verified scholarship catalogue. Image evidence opens in the app. Other supported evidence uses the device's link handler with a short-lived signed URL.

## Evidence review

Students submit their university ID and official academic record as separate files. Mentors also submit their scholarship award letter. The packet records the student number and academic term. Applicants who report GPA enter the previous semester GPA, cumulative GPA and scale. The form accepts pending results or a record that uses a different grading system. For an older single-file application, request the full packet before approval.

In the web administrator portal, **Analyze uploaded evidence** runs local text recognition on images and the first two PDF pages. The reviewer can then compare the application with an authorized registrar or issuer export. ScholarBridge has no automatic connection to university records. Use an export that the institution authorized for this review and check its provenance before relying on the comparison.

The comparison reads JSON in the browser. Use an object with `institution`, `source_reference` and `records`. Each record needs `student_number` as text. The comparison accepts `full_name`, `academic_status`, `term`, `sgpa`, `cgpa`, `scale`, `scholarship` and `award_year` when the issuing institution supplies them. A match reports agreement between the supplied fields and the application. The administrator records the final decision. The recognition workers and language model are served with the admin site. The portal keeps extracted text and the selected export in browser memory for the review, and neither goes to Gemini.

## Android public build

Use the **Android distribution APK** workflow once a dedicated ScholarBridge Supabase project and the live HTTPS API are ready. Set the repository variables `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (a publishable key also works), and `EXPO_PUBLIC_API_URL`. Store the organization-owned release keystore as `ANDROID_RELEASE_KEYSTORE_BASE64`. Set `ANDROID_RELEASE_KEY_ALIAS`, `ANDROID_RELEASE_KEYSTORE_PASSWORD`, and `ANDROID_RELEASE_KEY_PASSWORD` as Actions secrets.

The workflow checks Supabase Auth and the API's `/ready` endpoint, signs the APK with the release key, and uploads it with a checksum to the Actions run. API readiness confirms settings are present. Test an authenticated AI request separately to verify the provider and its credentials. Install the candidate on a clean phone and verify registration, email confirmation, sign-in, task persistence, mentor access, and sign-out before distributing it. Keep the release key backed up so future versions can update existing installations. The internal preview and public release use different signing identities.

1. Create or select a development Supabase project. Apply the versioned migrations. Enable email confirmation and configure mail delivery and app URLs. Test with two students, a mentor and a separately promoted administrator.
2. Deploy the API from the repository root with Node 22, `npm ci && npm run build -w @scholarbridge/api`, and `npm start -w @scholarbridge/api`. Supply the API environment from the hosting secret store. Verify GET /health and authenticated GET /v1/me.
3. Build the dashboard with `npm ci && npm run build -w @scholarbridge/admin`. Publish apps/admin/dist with its public build-time variables.
4. Set mobile public variables to deployed HTTPS endpoints. From apps/mobile link an authorized Expo project, configure signing and run `eas build --platform android --profile preview`. Verify the APK on a device and test account switching. Production iOS distribution requires corresponding Apple credentials.
5. Run the acceptance scenarios before enabling pilot accounts. Deployment URLs and APK links belong in the progress record after verification.

## Android preview from GitHub

Set repository Actions variables EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY and EXPO_PUBLIC_API_URL to public development values. Native builds embed these at build time. In Actions select Android preview APK and run the workflow on the intended commit. Download the artifact and extract app-release.apk. Installation requires an Android arm64 device. The generated project uses a development signing identity. Use your release keystore or EAS credentials for distribution.

The workflow can compile without service variables to check packaging. That build opens the configuration screen. Rebuild with configured public endpoints for the authenticated pilot.
