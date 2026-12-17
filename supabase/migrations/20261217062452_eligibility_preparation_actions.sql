create function public.save_eligibility_preparation_actions(task_titles text[])
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  applicant uuid := auth.uid();
  added integer;
begin
  if applicant is null or public.member_role_now() is distinct from 'student' then
    raise exception 'Sign in as a student to save preparation actions';
  end if;
  if task_titles is null or cardinality(task_titles) not between 1 and 8
    or exists (select 1 from unnest(task_titles) as item(title)
      where item.title is null or length(trim(item.title)) not between 1 and 250) then
    raise exception 'Supply between one and eight valid preparation actions';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(applicant::text, 42));
  insert into public.preparation_tasks (title)
  select distinct trim(item.title)
  from unnest(task_titles) as item(title)
  where not exists (
    select 1 from public.preparation_tasks as saved
    where saved.user_id = applicant and saved.title = trim(item.title)
  );
  get diagnostics added = row_count;
  return added;
end;
$$;
revoke all on function public.save_eligibility_preparation_actions(text[]) from public, anon;
grant execute on function public.save_eligibility_preparation_actions(text[]) to authenticated;
