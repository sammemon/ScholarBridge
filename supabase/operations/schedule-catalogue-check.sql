create extension if not exists pg_cron;

-- UTC. Validate the same published catalogue students rely on.
select cron.schedule(
  'scholarbridge-catalogue-check',
  '38 6,14,22 * * *',
  $job$
  do $check$
  begin
    if not exists (select 1 from public.scholarships where published) then
      raise exception 'ScholarBridge has no published scholarships';
    end if;
  end;
  $check$;
  $job$
);
