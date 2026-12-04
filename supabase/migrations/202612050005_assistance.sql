create table public.ai_sessions(id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.profiles on delete cascade,agent text not null check(agent in ('Navigator','Copilot','Sentinel')),question text not null check(length(question)<=2000),response jsonb not null check(octet_length(response::text)<40000),created_at timestamptz not null default now());
alter table public.ai_sessions enable row level security;
revoke all on public.ai_sessions from public,anon,authenticated;
grant select,insert(owner_id,agent,question,response) on public.ai_sessions to authenticated;
create policy own_ai on public.ai_sessions to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create table public.task_approvals(session_id uuid not null references public.ai_sessions on delete cascade,task_number integer not null,approved_at timestamptz not null default now(),primary key(session_id,task_number));
alter table public.task_approvals enable row level security;
revoke all on public.task_approvals from public,anon,authenticated;
create function public.approve_task(session_key uuid,task_index integer) returns void language plpgsql security definer set search_path='' as $$
declare title text;
begin
 if public.member_role_now() is distinct from 'student' or task_index not between 0 and 4 then raise exception 'Invalid approval';end if;
 select response->'tasks'->>task_index into title from public.ai_sessions where id=session_key and owner_id=auth.uid() and agent='Navigator';
 if title is null then raise exception 'Proposal unavailable';end if;
 insert into public.task_approvals values(session_key,task_index,now()) on conflict do nothing;
 if found then insert into public.preparation_tasks(user_id,title) values(auth.uid(),title);end if;
end $$;
revoke all on function public.approve_task(uuid,integer) from public;
grant execute on function public.approve_task(uuid,integer) to authenticated;

