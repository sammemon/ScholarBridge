# Deployment

1. Create or select a development Supabase project. Apply the versioned migrations. Enable email confirmation and configure mail delivery and app URLs. Test with two students, a mentor and a separately promoted administrator.
2. Deploy the API from the repository root with Node 22, `npm ci && npm run build -w @scholarbridge/api`, and `npm start -w @scholarbridge/api`. Supply the API environment from the hosting secret store. Verify GET /health and authenticated GET /v1/me.
3. Build the dashboard with `npm ci && npm run build -w @scholarbridge/admin`. Publish apps/admin/dist with its public build-time variables.
4. Set mobile public variables to deployed HTTPS endpoints. From apps/mobile link an authorized Expo project, configure signing and run `eas build --platform android --profile preview`. Verify the APK on a device and test account switching. Production iOS distribution requires corresponding Apple credentials.
5. Run the acceptance scenarios before enabling pilot accounts. Deployment URLs and APK links belong in the progress record after verification.

## Android preview from GitHub

Set repository Actions variables EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY and EXPO_PUBLIC_API_URL to public development values. Native builds embed these at build time. In Actions select Android preview APK and run the workflow on the intended commit. Download the artifact and extract app-release.apk. Installation requires an Android arm64 device. The generated project uses a development signing identity. Use your release keystore or EAS credentials for distribution.

The workflow can compile without service variables to check packaging. That build opens the configuration screen. Rebuild with configured public endpoints for the authenticated pilot.
