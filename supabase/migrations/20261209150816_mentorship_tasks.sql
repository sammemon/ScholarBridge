create table public.mentorship_tasks (
  id uuid primary key default gen_random_uuid(),
  mentorship_id uuid not null references public.mentorships(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 250),
  due date check (due between date '0001-01-01' and date '9999-12-31'),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index mentorship_tasks_mentorship_idx on public.mentorship_tasks (mentorship_id);
alter table public.mentorship_tasks enable row level security;
revoke all on public.mentorship_tasks from public, anon, authenticated;
grant select on public.mentorship_tasks to authenticated;
grant insert (mentorship_id, title, due), update (done) on public.mentorship_tasks to authenticated;

create policy mentorship_tasks_participant_read on public.mentorship_tasks
  for select to authenticated
  using (
    exists (
      select 1 from public.mentorships m
      where m.id = mentorship_id and (select auth.uid()) in (m.student_id, m.mentor_id)
    )
  );

create policy mentorship_tasks_mentor_add on public.mentorship_tasks
  for insert to authenticated
  with check (
    (select public.member_role_now()) = 'mentor'
    and exists (
      select 1 from public.mentorships m
      join public.mentor_applications a on a.user_id = m.mentor_id
      where m.id = mentorship_id
        and m.mentor_id = (select auth.uid())
        and m.status = 'active'
        and m.end_at > statement_timestamp()
        and a.status = 'approved'
    )
  );

create policy mentorship_tasks_student_update on public.mentorship_tasks
  for update to authenticated
  using (
    (select public.member_role_now()) = 'student'
    and exists (
      select 1 from public.mentorships m
      where m.id = mentorship_id and m.student_id = (select auth.uid())
    )
  )
  with check (
    (select public.member_role_now()) = 'student'
    and exists (
      select 1 from public.mentorships m
      where m.id = mentorship_id and m.student_id = (select auth.uid())
    )
  );

alter publication supabase_realtime add table public.mentorship_tasks;
