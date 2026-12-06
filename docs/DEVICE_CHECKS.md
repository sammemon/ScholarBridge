# Device checks

Build an APK using a development Supabase project and an API reachable from the test device. Use a disposable, confirmed student account with no personal data. Connect the device using adb and install the APK. Configure Maestro locally and keep the test password out of committed files and shell history.

The flow in .maestro/student-session.yaml signs in, saves a task, restarts the app, checks the task still exists and signs out. It clears this application's local state on the selected test device. Set Maestro variables STUDENT_EMAIL, STUDENT_PASSWORD, STUDENT_NAME and TASK_TITLE. Give the task a unique title per run. Invoke maestro test with the flow path and those variables. Validate on-screen selectors against the installed build before using the flow for a pilot.

For private Storage integration run node scripts/check-local-supabase.mjs against a local Supabase stack after applying migrations. It creates three confirmed fixture accounts, tests password login, verifies ownership and reads a synthetic document with two identities. It removes only the accounts and evidence created by that invocation. It requires the local anon key and local service role key in the process environment.

These suites require configured runtime services. The current session exercised embedded SQL, HTTP tests, the built dashboard entry screen and Expo bundling.

## Native preview on Windows

Choose x86_64 when dispatching the Android preview workflow for an Intel/AMD emulator. Choose arm64-v8a for a matching physical phone. Wait for Android to boot, download and extract the corresponding APK, then run scripts/show-android-preview.ps1 with -Apk, -Serial and -Adb. Pass -Screenshot to save an image from the guest display. The script checks the React Native shared library against the primary device architecture and checks the actual Android view hierarchy after launch.

## Student demo

Open the welcome screen and select Try the student demo, or tap Get started and enter student@scholarbridge.demo with the password BridgeDemo2026. The demo is available when the build has no Supabase configuration. It uses sample records and clears session changes when you exit.
