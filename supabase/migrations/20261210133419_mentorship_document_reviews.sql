create table public.document_reviews (
  id uuid primary key default gen_random_uuid(),
  mentorship_id uuid not null references public.mentorships on delete cascade,
  student_id uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  shared boolean not null default false,
  file_path text generated always as (student_id::text || '/' || id::text || '.pdf') stored unique,
  created_at timestamptz not null default now()
);

create index document_reviews_mentorship_idx on public.document_reviews (mentorship_id);
alter table public.document_reviews enable row level security;
revoke all on public.document_reviews from public, anon, authenticated;
grant select on public.document_reviews to authenticated;
grant insert (mentorship_id, title), update (shared) on public.document_reviews to authenticated;

create policy document_review_student_read on public.document_reviews
  for select to authenticated using (student_id = (select auth.uid()));

create policy document_review_mentor_read on public.document_reviews
  for select to authenticated using (
    shared and (select public.member_role_now()) = 'mentor'
    and exists (
      select 1 from public.mentorships m
      join public.mentor_applications a on a.user_id = m.mentor_id
      where m.id = mentorship_id and m.mentor_id = (select auth.uid())
        and m.status = 'active' and m.end_at > statement_timestamp() and a.status = 'approved'
    )
  );

create policy document_review_start on public.document_reviews
  for insert to authenticated with check (
    student_id = (select auth.uid()) and (select public.member_role_now()) = 'student'
    and exists (
      select 1 from public.mentorships m where m.id = mentorship_id and m.student_id = document_reviews.student_id
        and m.status = 'active' and m.end_at > statement_timestamp()
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mentorship-documents', 'mentorship-documents', false, 5242880, array['application/pdf']);

create policy mentorship_document_read on storage.objects
  for select to authenticated using (
    bucket_id = 'mentorship-documents'
    and exists (select 1 from public.document_reviews d where d.file_path = name)
  );

create policy mentorship_document_upload on storage.objects
  for insert to authenticated with check (
    bucket_id = 'mentorship-documents'
    and exists (
      select 1 from public.document_reviews d
      join public.mentorships m on m.id = d.mentorship_id
      where d.file_path = name and d.student_id = (select auth.uid()) and not d.shared
        and m.status = 'active' and m.end_at > statement_timestamp()
    )
  );

create schema if not exists private;
grant usage on schema private to authenticated;

-- Keep the Storage lookup in a separate invoker query. Its read policy
-- checks the review row, whose SELECT policies never query Storage.
create function private.mentorship_document_exists(path text) returns boolean
language plpgsql stable security invoker set search_path = ''
as $$
begin
  return exists (
    select 1 from storage.objects o where o.bucket_id = 'mentorship-documents' and o.name = path
  );
end;
$$;
revoke all on function private.mentorship_document_exists(text) from public, anon;
grant execute on function private.mentorship_document_exists(text) to authenticated;

create policy document_review_share on public.document_reviews
  for update to authenticated
  using (student_id = (select auth.uid()) and not shared)
  with check (
    student_id = (select auth.uid()) and shared
    and exists (
      select 1 from public.mentorships m where m.id = mentorship_id and m.student_id = document_reviews.student_id
        and m.status = 'active' and m.end_at > statement_timestamp()
    )
    and private.mentorship_document_exists(file_path)
  );

create table public.document_review_feedback (
  review_id uuid primary key references public.document_reviews on delete cascade,
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

alter table public.document_review_feedback enable row level security;
revoke all on public.document_review_feedback from public, anon, authenticated;
grant select on public.document_review_feedback to authenticated;
grant insert (review_id, body) on public.document_review_feedback to authenticated;

create policy document_feedback_read on public.document_review_feedback
  for select to authenticated using (
    exists (select 1 from public.document_reviews d where d.id = review_id and d.shared)
  );

create policy document_feedback_write on public.document_review_feedback
  for insert to authenticated with check (
    (select public.member_role_now()) = 'mentor'
    and exists (
      select 1 from public.document_reviews d
      join public.mentorships m on m.id = d.mentorship_id
      where d.id = review_id and d.shared and m.mentor_id = (select auth.uid())
    )
  );
