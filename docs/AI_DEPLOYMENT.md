# ScholarMind deployment

Build the API with npm run build -w @scholarbridge/api. Its compiled entry point is dist/apps/api/src/server.js. The Edge packaging script includes the gateway and shared eligibility and matching code. Deploy the API first, then validate each approved role before rolling out mobile and admin clients. This milestone does not require a migration.
