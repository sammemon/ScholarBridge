# ScholarMind deployment

Build the API with npm run build -w @scholarbridge/api. Its compiled entry point is dist/apps/api/src/server.js. The Edge packaging script includes the gateway and shared eligibility and matching code. Deploy the API first, then validate each approved role before rolling out mobile and admin clients. This milestone does not require a migration.

The hosted scholarbridge-api function runs version 6, packaged from c11910c. Readiness returned auth and AI configured. Anonymous workspace calls returned 401. A signed-in pending student saw the approval requirement on both workspace and Gemini routes. Approval and active mentorship scenarios were tested with fixtures. The preview APK uses the repository’s public API URL. The local web preview uses a loopback relay to the same hosted function.
