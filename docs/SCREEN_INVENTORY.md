# Screen inventory

Inspected the rendered Figma Make welcome screen, demo account chooser, and student, mentor and administrator dashboards in Edge. The prototype uses Inter and dark blue body text (RGB 20, 35, 52). Its demo account chooser explicitly labels fictional identities. Those accounts are excluded from the app.

| Prototype surface observed | Prototype navigation or content | Application mapping |
|---|---|---|
| Welcome and demo chooser | Get started, sign in, student, verified mentor, administrator | Supabase registration and sign-in. Existing authenticated roles route to their own experience. |
| Student home | Goal, readiness, recommendations, tracker, deadlines. Home, Explore, AI Agent, Mentorship, Profile | Live study goal, task progress, saved application counts, target dates, catalogue recommendations, verification status and preparation resources. Separate Explore, AI, Mentors and Profile tabs, with the application tracker accessible from Home and Explore. |
| Mentor home | Capacity, requests, posts, sessions. Home, Explore, AI Copilot, Mentorship, Profile | Applications, private evidence, offers, unified cases, community publication and AI guidance. |
| Administrative overview | Accounts, review queue, reports, Sentinel briefing. Overview, AI Sentinel, Verification, Reports, Users | Role-checked case review, private evidence, counts, moderation and audit history. Sentinel includes aggregate briefings. User management remains incomplete. |

## V2 application checks

The welcome dialog, sign-in entry, both registration form variants, required-field errors and next-step scrolling passed browser checks across desktop and 360 px and 320 px mobile layouts. These are form interaction checks. The hosted email and password lifecycle still requires its device acceptance run.

The 390 px connected fixture checked Profile, pre-verification navigation, Explore comparison, HEC eligibility, exiting a hypothetical scenario, saving preparation actions, moving into the application plan and opening the match explanation. The mobile administrative fixture checked role denial, dashboard navigation, a student decision and operations. The web administrative fixture checked document reading, comparison and both student and mentor decision paths.

Remaining manual coverage includes a complete click-through of live messaging, uploads, notification delivery, native keyboard layouts, screen readers and physical device lifecycle behavior.

