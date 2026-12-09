insert into public.scholarships (title, country, degree, field, funding, source, checked_on, requirements, published)
values
  (
    'DAAD Development-Related Postgraduate Courses (EPOS)', 'Germany', 'Master / PhD', 'Development-related fields',
    'Competitive DAAD scholarship for selected postgraduate courses.',
    'https://www.daad.de/en/information-services-for-higher-education-institutions/further-information-on-daad-programmes/epos/',
    '2026-12-09',
    'Check the current DAAD call for the eligible country list, professional experience requirements, and the course-specific application deadline.',
    true
  ),
  (
    'Stipendium Hungaricum for Pakistan', 'Hungary', 'Bachelor / Master / PhD', null,
    'Review the current call for the scholarship benefits and available degrees.',
    'https://islamabad.mfa.gov.hu/en/stipendium-hungaricum-scholarship-programme-pakistan',
    '2026-12-09',
    'Pakistani applicants should follow the current Higher Education Commission and Hungarian programme instructions. Check the eligible fields and submit to both application portals when required.',
    true
  ),
  (
    'France Excellence Eiffel', 'France', 'Master / PhD', 'Priority study fields',
    'Scholarships for selected international master’s and doctoral candidates.',
    'https://www.campusfrance.org/en/the-france-excellence-eiffel-scholarship-program',
    '2026-12-09',
    'Apply through a French higher education institution that agrees to nominate you. Ask the institution for its internal deadline and check the current call for eligibility.',
    true
  )
on conflict (title) do nothing;

create table public.scholarship_applications (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  scholarship_id uuid not null references public.scholarships(id) on delete cascade,
  status text not null default 'saved' check (status in ('saved', 'preparing', 'submitted', 'decided')),
  target_date date check (target_date between date '0001-01-01' and date '9999-12-31'),
  primary key (user_id, scholarship_id)
);

create index scholarship_applications_scholarship_idx
  on public.scholarship_applications (scholarship_id);

alter table public.scholarship_applications enable row level security;
revoke all on public.scholarship_applications from public, anon, authenticated;
grant select, delete on public.scholarship_applications to authenticated;
grant insert (scholarship_id), update (status, target_date) on public.scholarship_applications to authenticated;

create policy application_read on public.scholarship_applications for select to authenticated
  using (user_id = (select auth.uid()) and (select public.member_role_now()) = 'student');

create policy application_add on public.scholarship_applications for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.member_role_now()) = 'student'
    and exists (
      select 1 from public.scholarships s
      where s.id = scholarship_id and s.published
    )
  );

create policy application_update on public.scholarship_applications for update to authenticated
  using (user_id = (select auth.uid()) and (select public.member_role_now()) = 'student')
  with check (user_id = (select auth.uid()) and (select public.member_role_now()) = 'student');

create policy application_remove on public.scholarship_applications for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.member_role_now()) = 'student');
