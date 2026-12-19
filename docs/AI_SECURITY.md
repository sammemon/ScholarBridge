# ScholarMind security

Express derives the actor and role from Supabase Auth. Unauthorized intents and extra identity parameters are rejected. Queries use caller RLS. Copilot checks approval and filters by the caller’s mentor ID. The server chooses every tool and does not accept executable instructions.

Both member endpoints require a confirmed email and current approval. The student check uses the newest review. The workspace returns 403 for missing or pending approval and 503 if review status cannot be read. Session tools filter both the case and its tasks by participant. Mentor task queries also require active status and a future end date. An inaccessible case returns an unavailable result without disclosing whether it exists.
