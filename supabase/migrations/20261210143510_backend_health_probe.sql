-- The public health check verifies the schema without exposing member data.
create function public.backend_database_health() returns boolean
language sql stable security invoker set search_path = ''
as $$
  select pg_catalog.to_regclass('public.scholarships') is not null
    and pg_catalog.to_regclass('public.profiles') is not null;
$$;

revoke all on function public.backend_database_health() from public, anon, authenticated;
grant execute on function public.backend_database_health() to anon;
