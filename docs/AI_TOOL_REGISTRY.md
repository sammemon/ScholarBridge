# AI tool and action inventory

| Workspace tool | Validated result | Permission |
| --- | --- | --- |
| Academic preferences | Profile field map, internal to the workflow | Student, owner only |
| Published catalogue | Up to twelve programme records with HTTPS sources | Student |
| Verified mentor directory | Up to sixty validated directory entries | Student |
| Mentor workload | Nonnegative counts of assigned pending and active cases | Approved mentor, caller-scoped |
| Verification queue | Nonnegative aggregate counts | Administrator |

The workspace executes up to three tools with one ten-second deadline. Scope is derived from the caller. Tool errors become unavailable statuses, and the audit event excludes the underlying records. Student and mentor session tools accept a mentorship UUID. They verify participant scope before reading tasks and restrict completed summaries to the student.

The current assistant is source-grounded with one explicit approval action. The provider returns bounded guidance and proposed task titles. It does not dispatch application tools. The authenticated application owns all database calls.

| Operation | Input and output | Authorization | Approval and audit |
| --- | --- | --- | --- |
| Retrieve published catalogue | Select up to eight published programme records and their source IDs | Authenticated assistant request; caller database permissions | Read only; citation IDs checked before response storage |
| Include academic context | Opt-in flag; server selects an allow-listed subset of strings from the caller’s profile | Student alone; unavailable for Gemini | User consents per request; never includes evidence uploads |
| Save proposed preparation task | `approve_task(session_key, task_index)`; creates one owned task | Student; caller must own a Navigator session | Approve a specific displayed task; approval primary key makes execution idempotent |
| Review case evidence | Selected signed-in admin case, private PDF/image and optional authorized export | Existing administrator permissions and private Storage policies | Local assessment only. An independent administrator decision is stamped by the database |

The provider call has a 25-second timeout. AI responses are schema-validated and unknown catalogue citations reject the result. AI sessions remain owner-writable through the Data API, so their contents cannot prove provider provenance. Immutable execution provenance, per-account quotas and a full approval state machine remain open.
