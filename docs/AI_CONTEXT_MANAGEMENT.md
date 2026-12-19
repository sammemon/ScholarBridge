# ScholarMind context

Workspace cards contain programme facts, mentor matches, aggregate counts or the participant’s own case summary. The caller’s Supabase token scopes all reads. The workspace stores run IDs, intent, tool names and statuses under the owner in ai_sessions with response.kind set to workspace. Case identifiers, goals, grades and findings stay outside this record. A failed history write sets historySaved to false. Provider sessions use a different response shape. User-visible history and memory controls remain open.
