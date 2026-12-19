# AI assistance

## ScholarMind workspace

The workspace endpoint accepts five typed intents behind the existing Supabase authentication middleware. It derives role and ownership from the caller, selects registered read-only tools, and returns source links and validated execution statuses. It shares business rules with the mobile app. Live provider guidance continues to use the existing assistant route.

```mermaid
sequenceDiagram
  participant UI as Mobile or admin
  participant API as Express and Supabase Auth
  participant SM as ScholarMind workspace
  participant DB as Supabase
  UI->>API: Typed intent and session
  API->>SM: Verified user and role
  SM->>DB: Latest member approval or administrator role
  SM->>DB: Scoped reads with caller token
  SM->>SM: Validate results and apply shared rules
  SM->>DB: Save owner-scoped run metadata
  SM-->>UI: Result cards and execution statuses
  UI->>DB: Explicit save of a preparation task
```

See the [agent workflows](AGENT_WORKFLOWS.md) and [deployment checks](AI_DEPLOYMENT.md).

```mermaid
erDiagram
  profiles ||--o{ student_verifications : submits
  profiles ||--o| mentor_applications : submits
  profiles ||--o{ ai_sessions : owns
  profiles ||--o{ mentorships : joins
  mentorships ||--o{ mentorship_tasks : contains
  ai_sessions ||--o{ task_approvals : authorizes
```

The API verifies the session and derives a role before dispatch. It retrieves published catalogue entries with the caller's access token. Provider adapters accept a model from the environment and use a timeout. The response schema bounds guidance, uncertainty, source identifiers, and suggested tasks. Unknown citations reject the response. Only student proposals expose a save action. The database function checks ownership and records each approval once in the transaction that creates the task.

The initial retrieval set contains at most eight records. Confirmed email and current approval are required across member provider modes on the V2 branch. Gemini receives only curated public topics and catalogue facts. Sentinel's case analysis is a separate local OCR and registrar comparison workflow for reviewers. See the [tool and action inventory](AI_TOOL_REGISTRY.md). Richer retrieval, opt-in application document feedback, wider tool dispatch and independent execution auditing remain open.

