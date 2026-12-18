# ScholarMind security

Express derives the actor and role from Supabase Auth. Unauthorized intents and extra identity parameters are rejected. Queries use caller RLS. Copilot checks approval and filters by the caller’s mentor ID. The server chooses every tool and does not accept executable instructions.
