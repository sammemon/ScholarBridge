# Deployment

## Connect a hosted Supabase project

Use a dedicated project and apply the SQL files in `supabase/migrations` in filename order. Enable email confirmation and configure sender details and return links before real registrations. Verify that the student and mentor evidence buckets remain private and that only assigned roles can read or decide review submissions.

Set `SCHOLARBRIDGE_SUPABASE_URL` and `SCHOLARBRIDGE_SUPABASE_PUBLIC_KEY` in the local shell, then run `node scripts/configure-supabase.mjs`. It writes the project URL and public client key to ignored environment files for the API, admin dashboard, and mobile app. It preserves unrelated settings and refuses service keys. Restart running development processes after editing environment files.

Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as GitHub Actions variables for a connected Android preview. Mobile profile loading and onboarding use Supabase regardless of API availability. Set `EXPO_PUBLIC_API_URL` to the live Express URL for the AI features. Set backend AI credentials only in the API host’s secret store.

## Express on Supabase Edge Functions

The connected project's API base URL is `https://oolasmtbyljpkcdcmxkh.supabase.co/functions/v1/scholarbridge-api`. Run `node scripts/package-edge-api.mjs` from the repo root to prepare the four deployment files. The package reuses the Express application and the npm lockfile. Deploy the files as the `scholarbridge-api` Edge Function with `index.ts` as the entrypoint and `deno.json` as the import map. Express verifies the user token on all `/v1` routes and uses that token for database access. Supabase supplies the project URL and legacy public key to the function.

Store `AI_PROVIDER`, `AI_MODEL`, and `AI_API_KEY` in Supabase Edge Function secrets. If a custom OpenAI-compatible provider requires an API base URL, also set `AI_BASE_URL`. Verify `GET /health`, `GET /ready`, and a real signed-in AI request before distributing a build with AI enabled.

## Administrator dashboard

The dashboard runs at [ScholarBridge Administration](https://sammemon.github.io/ScholarBridge/). The GitHub Pages workflow uses only published client settings. Supabase Auth and row-level policies restrict the review queues, evidence and moderation actions to accounts with the administrator role. Ask the project owner to designate an existing confirmed ScholarBridge account before provisioning the first administrator. The same checkout can still be built for Vercel using `vercel.json`.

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
