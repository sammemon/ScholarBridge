alter table public.mentor_applications
  add column onboarding_details jsonb not null default '{}'::jsonb
  check (
    jsonb_typeof(onboarding_details) = 'object'
    and octet_length(onboarding_details::text) <= 12000
    and not jsonb_path_exists(onboarding_details, '$.* ? (@.type() != "string")')
  );
grant insert(onboarding_details) on public.mentor_applications to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('student-evidence','student-evidence',false,5242880,array['application/pdf','image/jpeg','image/png']);

create policy student_evidence_upload on storage.objects
  for insert to authenticated with check (
    bucket_id = 'student-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.member_role_now()) = 'student'
  );
create policy student_evidence_read on storage.objects
  for select to authenticated using (
    bucket_id = 'student-evidence'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.member_role_now()) = 'admin')
  );

create table public.student_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  institution text not null check (length(trim(institution)) between 1 and 200),
  academic_status text not null check (academic_status in ('Currently enrolled','Graduated','On a break')),
  evidence_path text not null check (split_part(evidence_path,'/',1) = user_id::text),
  status text not null default 'submitted' check (status in ('submitted','approved','changes_requested','rejected')),
  reason text,
  reviewer uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (status = 'submitted' or length(trim(coalesce(reason,''))) between 1 and 3000)
);
create index student_verifications_owner_created on public.student_verifications(user_id, created_at desc);
create unique index student_verifications_one_open_or_verified
  on public.student_verifications(user_id) where status in ('submitted','approved');
alter table public.student_verifications enable row level security;
revoke all on public.student_verifications from public,anon,authenticated;
grant select, insert(user_id,institution,academic_status,evidence_path), update(status,reason)
  on public.student_verifications to authenticated;
create policy student_verifications_read on public.student_verifications
  for select to authenticated using (user_id = (select auth.uid()) or (select public.member_role_now()) = 'admin');
create policy student_verifications_submit on public.student_verifications
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (select public.member_role_now()) = 'student'
    and exists (
      select 1 from storage.objects object
      where object.bucket_id = 'student-evidence'
        and object.name = student_verifications.evidence_path
    )
  );
create policy student_verifications_decide on public.student_verifications
  for update to authenticated
  using ((select public.member_role_now()) = 'admin' and status = 'submitted')
  with check ((select public.member_role_now()) = 'admin' and status in ('approved','changes_requested','rejected'));

create function public.stamp_student_verification_decision()
  returns trigger language plpgsql set search_path = '' as $$
begin
  new.reviewer := auth.uid();
  new.reviewed_at := now();
  return new;
end;
$$;
create trigger student_verifications_stamp_decision before update
  on public.student_verifications for each row execute function public.stamp_student_verification_decision();
