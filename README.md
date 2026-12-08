# ScholarBridge

An intelligent, verified peer-mentorship platform for European scholarship applications. Pakistani students can build an academic profile, find scholarship recipients with relevant experience, and organize their preparation with a mentor.

**MUET Jamshoro · Computer Systems Engineering · Final Year Design Project · Group 08**

Muhammad Faiz Jhatial (23CS020), Sohail Ahmed Memon (23CS066), and Moiz Ahmed (23CS111).

## Download for Android

[Download ScholarBridge 0.3.1 for Android](https://github.com/sammemon/ScholarBridge/releases/download/v0.3.1-preview/ScholarBridge-0.3.1-Android-arm64.apk) or open [GitHub Releases](https://github.com/sammemon/ScholarBridge/releases) and select the APK under **Assets**. The APK targets arm64 Android phones.

Open the APK on your phone and follow the Android installation prompts. To explore the app, tap **Try the student demo**. The preview includes the account dialog and student and mentor questionnaires. Live registration and document submission need a configured backend.

## Run locally

Install Node 22.20 or later in the 22 series, npm 10, and Docker for local Supabase. From the repository root run `npm ci`, `npm run db:start`, then `npm run db:reset` against your **local development instance only**. The reset recreates local tables and loads the seed file. Obtain the URL and public anon key from the local CLI output. For hosted development, apply the SQL migrations in filename order to the intended project.

Copy each application's `.env.example` to `.env` in the same directory. Configure the API with the Supabase URL and anon key. Configure the mobile app with the same public values and the Express URL. On a physical device use a reachable LAN address for both services. Configure the dashboard with the public Supabase values. Use the server environment for AI credentials.

Run `npm run dev` from the root, or launch each app with `npm run dev -w @scholarbridge/api`, `npm run dev -w @scholarbridge/mobile`, or `npm run dev -w @scholarbridge/admin`. Express defaults to port 4000. Expo prints device connection instructions. Vite prints the dashboard URL.

Follow the [email setup guide](docs/EMAIL_SETUP.md) to configure Supabase SMTP and the confirmation and password recovery codes used in the mobile app. Provision the first administrator by promoting a confirmed account from a trusted SQL session after verifying its identity. Public registration grants only student or mentor access.

## Implementation and verification

The mobile app uses Expo Router, React Native, SecureStore, and Supabase. Express verifies bearer tokens with Supabase Auth. PostgreSQL handles role enforcement, verification decisions, message visibility, task ownership, and mentorship transitions. The React dashboard provides a mentor review queue. The AI API sends a consenting user's question and official scholarship records to a configured provider. The development catalogue contains a source-linked Erasmus Mundus programme family overview.

Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`. An Expo Android export contains JavaScript and assets. EAS must build the signed installable application separately.

See [progress](docs/PROGRESS.md), [known issues](docs/KNOWN_ISSUES.md), [architecture](docs/ARCHITECTURE.md), [requirements](docs/REQUIREMENTS.md), and [deployment](docs/DEPLOYMENT.md).

## Project page and pilot

Run `npm run dev -w @scholarbridge/web` to open the public project page. See the [rendered project page](docs/screenshots/project-page.png), [pilot worksheet](docs/PILOT_PROTOCOL.md), and [device checks](docs/DEVICE_CHECKS.md). The administrator dashboard includes an AI Sentinel briefing for aggregate queue counts.
