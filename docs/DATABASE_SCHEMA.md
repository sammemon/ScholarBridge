# Data relationships

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : initializes
  PROFILES ||--o| ACADEMIC_PROFILES : owns
  PROFILES ||--o| MENTOR_APPLICATIONS : submits
  MENTOR_APPLICATIONS ||--o{ REVIEW_HISTORY : records
  PROFILES ||--o| MENTOR_OFFERS : configures
  MENTOR_OFFERS ||--o{ MENTORSHIPS : receives
  PROFILES ||--o{ MENTORSHIPS : requests
  MENTORSHIPS ||--o{ MESSAGES : contains
  PROFILES ||--o{ PREPARATION_TASKS : owns
  PROFILES ||--o{ AI_SESSIONS : asks
  AI_SESSIONS ||--o{ TASK_APPROVALS : records
```

Scholarships store dated source records. Storage objects hold private evidence under the submitting mentor's UUID. Migrations define the authoritative column constraints and grants.
