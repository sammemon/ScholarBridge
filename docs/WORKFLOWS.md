# Platform workflows

```mermaid
flowchart LR
  Student --> Academic[Academic profile]
  Student --> Catalogue[Programme requirements]
  Student --> Ranking[Explainable recommendations]
  Mentor --> Evidence[Private evidence]
  Administrator --> Review[Verification decision]
  Evidence --> Review --> Ranking
  Ranking --> Request[Mentorship request]
  Mentor --> Acceptance[Accept within capacity]
  Request --> Acceptance --> Conversation[Participant conversation]
  Student --> Navigator[Ask AI Navigator]
  Navigator --> Proposal[Proposed preparation task]
  Student --> Approval[Explicit approval]
  Proposal --> Approval --> Tracker[Preparation tracker]
```

```mermaid
sequenceDiagram
  actor S as Student
  participant M as Expo app
  participant A as Express
  participant DB as Supabase
  participant L as Model provider
  S->>M: Send question with consent
  M->>A: Question and session token
  A->>DB: Validate session and retrieve published facts
  A->>L: Question and catalogue context
  L-->>A: Structured response
  A->>A: Check schema and source identifiers
  A->>DB: Store response with owner
  A-->>M: Guidance and proposals
  S->>M: Approve one task
  M->>DB: approve_task with session and task index
  DB->>DB: Check ownership and insert once
```
