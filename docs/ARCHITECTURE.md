# Architecture

Expo Router and the administrative React app authenticate with Supabase Auth. Clients send access tokens to Express. Express verifies tokens with Auth and forwards the caller's token to PostgREST. PostgreSQL enforces ownership and role permissions for direct SDK calls as well as API requests. Privileged transitions belong in narrow database functions. The service key is unnecessary for normal requests.
