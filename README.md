# ScholarBridge

An intelligent, verified peer-mentorship platform for European scholarship applications. Pakistani students can build an academic profile, find scholarship recipients with relevant experience, and organize their preparation with a mentor.

**MUET Jamshoro · Computer Systems Engineering · Final Year Design Project · Group 08**

Muhammad Faiz Jhatial (23CS020), Sohail Ahmed Memon (23CS066), and Moiz Ahmed (23CS111).

## Download for Android

Open [GitHub Releases](https://github.com/sammemon/ScholarBridge/releases) and download the APK under **Assets**. The connected builds target arm64 Android phones and use the hosted ScholarBridge Supabase project for account access, verification, and application tracking.

The GitHub preview builds use a development signing key. See [deployment](docs/DEPLOYMENT.md) for the separate distribution workflow and production signing requirements.

## Run locally

Install Node 22.20 or later in the 22 series, npm 10, and Docker for local Supabase. From the repository root run `npm ci`, `npm run db:start`, then `npm run db:reset` against your **local development instance only**. The reset recreates local tables and loads the seed file. Obtain the URL and public anon key from the local CLI output. For hosted development, apply the SQL migrations in filename order to the intended project.

Copy each application's `.env.example` to `.env` in the same directory. Configure the API with the Supabase URL and anon key. Configure the mobile app with the same public values and the Express URL. On a physical device use a reachable LAN address for both services. Configure the dashboard with the public Supabase values. Use the server environment for AI credentials.

Run `npm run dev` from the root, or launch each app with `npm run dev -w @scholarbridge/api`, `npm run dev -w @scholarbridge/mobile`, or `npm run dev -w @scholarbridge/admin`. Express defaults to port 4000. Expo prints device connection instructions. Vite prints the dashboard URL.

Follow the [email setup guide](docs/EMAIL_SETUP.md) to configure Supabase SMTP and the confirmation and password recovery codes used in the mobile app. Provision the first administrator by promoting a confirmed account from a trusted SQL session after verifying its identity. Public registration grants only student or mentor access.

## Implementation and verification

The app uses Expo Router, React Native, SecureStore, and Supabase. Express verifies bearer tokens with Supabase Auth. PostgreSQL enforces account roles, message visibility, task ownership, verification and mentorship decisions. Students can browse, check published criteria, compare programmes, and plan applications before submitting evidence. The web administration portal reviews students and mentors. Sentinel reads evidence in the reviewer’s browser and supports comparison with an authorized university export. Live Gemini assistance uses fixed public topics and requires confirmed email and approval.

Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`. An Expo Android export contains JavaScript and assets. EAS must build the signed installable application separately.

Start with the [V2 feature audit](docs/FEATURE_AUDIT.md) for evidence, incomplete features, and pilot blockers. Also see [progress](docs/PROGRESS.md), [known issues](docs/KNOWN_ISSUES.md), [architecture](docs/ARCHITECTURE.md), [requirements](docs/REQUIREMENTS.md), and [deployment](docs/DEPLOYMENT.md).

The [ScholarMind workspace](docs/AGENT_WORKFLOWS.md) connects eligibility and mentor matching, mentor workload, and administrative queues to role-scoped tools. The [AI architecture](docs/AI_ARCHITECTURE.md) explains how it fits alongside live guidance.

## Project page and pilot

Run `npm run dev -w @scholarbridge/web` to open the public project page. See the [rendered project page](docs/screenshots/project-page.png), [pilot worksheet](docs/PILOT_PROTOCOL.md), and [device checks](docs/DEVICE_CHECKS.md).
