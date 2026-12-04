# API

GET /health returns process liveness. All /v1 routes require Authorization: Bearer <Supabase access token>. GET /v1/me returns the caller's name, role and ID. GET /v1/academic returns the caller's draft or null. PUT /v1/academic accepts details (string map), step (0–4), and complete (boolean). POST /v1/assistant requires a question and consent: true. Responses include guidance, uncertainty, validated catalogue sources, and proposed tasks.

Mobile and dashboard also use Supabase PostgREST and Storage under RLS. mentor_directory lists available verified profiles. request_mentorship accepts mentor, goal_text and duration_weeks. change_mentorship accepts case_id and decision. approve_task accepts session_key and zero-based task_index. Each privileged function derives the caller from the JWT.

