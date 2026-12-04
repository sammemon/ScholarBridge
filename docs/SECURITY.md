# Access model

Auth creates an immutable-by-client role in profiles. SQL column grants limit profile edits to the name. Academic records belong to one student. The mentor directory excludes private evidence paths. Storage accepts restricted document types up to five megabytes, and grants reads only to the owner or an administrator. Administrators record review reasons. The database stamps each review with the authenticated reviewer and server time.

Mentorship transitions check the actor and current status. Only members can read the corresponding messages, and posting requires an active case before its end time. Sensitive credentials belong only in the API environment. AI receives a question and a limited catalogue, without bearer tokens or evidence. AI history is user-owned and should not serve as immutable provider billing evidence.

Before a pilot, run hosted isolation tests, validate email recovery and signed evidence URLs, test media content validation, configure retention, offline cache clearing, audit retention, and per-account AI limits.
