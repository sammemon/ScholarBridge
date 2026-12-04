create table public.mentor_offers(
 mentor_id uuid primary key references public.profiles on delete cascade,
 accepting boolean not null default false, capacity smallint not null check(capacity between 1 and 20),
 traits jsonb not null check(jsonb_typeof(traits)='object' and octet_length(traits::text)<10000)
);
alter table public.mentor_offers enable row level security;
revoke all on public.mentor_offers from public,anon,authenticated;
grant select,insert,update on public.mentor_offers to authenticated;
create policy own_offer on public.mentor_offers to authenticated using(mentor_id=auth.uid() and public.member_role_now()='mentor') with check(mentor_id=auth.uid() and public.member_role_now()='mentor');
create table public.mentorships(
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles on delete cascade,
 mentor_id uuid not null references public.mentor_offers on delete cascade, goal text not null check(length(trim(goal)) between 1 and 1500),
 weeks smallint not null check(weeks between 1 and 26),
 status text not null default 'pending' check(status in ('pending','active','declined','cancelled','completed','expired')),
 created_at timestamptz not null default now(),start_at timestamptz,end_at timestamptz
);
create unique index unique_open_pair on public.mentorships(student_id,mentor_id) where status in ('pending','active');
alter table public.mentorships enable row level security;
revoke all on public.mentorships from public,anon,authenticated;
grant select on public.mentorships to authenticated;
create policy participant_read on public.mentorships for select to authenticated using(auth.uid() in (student_id,mentor_id));
create function public.mentor_directory() returns table(id uuid,full_name text,scholarship text,biography text,traits jsonb,capacity smallint,active bigint)
language sql stable security definer set search_path='' as $$
 select o.mentor_id,p.full_name,a.scholarship,a.biography,o.traits,o.capacity,n.active from public.mentor_offers o
 join public.profiles p on p.id=o.mentor_id join public.mentor_applications a on a.user_id=o.mentor_id
 cross join lateral(select count(*) active from public.mentorships m where m.mentor_id=o.mentor_id and m.status='active' and m.end_at>now()) n
 where o.accepting and a.status='approved' and n.active<o.capacity
$$;
create function public.request_mentorship(mentor uuid, goal_text text, duration_weeks smallint) returns uuid
language plpgsql security definer set search_path='' as $$
declare new_id uuid;
begin
 if public.member_role_now() is distinct from 'student' or not exists(select 1 from public.mentor_directory() where id=mentor) then raise exception 'Mentor unavailable'; end if;
 update public.mentorships set status='expired' where mentor_id=mentor and student_id=auth.uid() and status='active' and end_at<=now();
 insert into public.mentorships(student_id,mentor_id,goal,weeks) values(auth.uid(),mentor,goal_text,duration_weeks) returning id into new_id;
 return new_id;
end $$;
create function public.change_mentorship(case_id uuid, decision text) returns void language plpgsql security definer set search_path='' as $$
declare m public.mentorships; slots integer;
begin
 select * into strict m from public.mentorships where id=case_id and auth.uid() in(student_id,mentor_id) for update;
 if decision='active' and m.status='pending' and auth.uid()=m.mentor_id then
  select capacity into slots from public.mentor_offers where mentor_id=m.mentor_id and accepting for update;
  perform 1 from public.mentor_applications where user_id=m.mentor_id and status='approved' for share;
  if not found or slots is null or slots <= (select count(*) from public.mentorships where mentor_id=m.mentor_id and status='active' and end_at>now()) then raise exception 'Mentor unavailable'; end if;
  update public.mentorships set status='active',start_at=now(),end_at=now()+m.weeks*interval '7 days' where id=case_id;
 elsif (decision='declined' and m.status='pending' and auth.uid()=m.mentor_id) or (decision='cancelled' and m.status in ('pending','active')) or (decision='completed' and m.status='active') then
  update public.mentorships set status=decision where id=case_id;
 else raise exception 'Invalid transition'; end if;
end $$;
revoke all on function public.mentor_directory(), public.request_mentorship(uuid,text,smallint),public.change_mentorship(uuid,text) from public;
grant execute on function public.mentor_directory(),public.request_mentorship(uuid,text,smallint),public.change_mentorship(uuid,text) to authenticated;
create table public.messages(id uuid primary key default gen_random_uuid(),mentorship_id uuid not null references public.mentorships on delete cascade,sender_id uuid not null default auth.uid() references public.profiles on delete cascade,body text not null check(length(trim(body)) between 1 and 4000),created_at timestamptz not null default now());
alter table public.messages enable row level security;
revoke all on public.messages from public,anon,authenticated;
grant select,insert(mentorship_id,body) on public.messages to authenticated;
create policy participant_messages on public.messages for select to authenticated using(exists(select 1 from public.mentorships m where m.id=mentorship_id));
create policy active_send on public.messages for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.mentorships m where m.id=mentorship_id and m.status='active' and m.end_at>now()));
alter publication supabase_realtime add table public.messages;
