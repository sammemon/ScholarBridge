create table public.scholarships(
 id uuid primary key default gen_random_uuid(), title text not null unique,
 country text, degree text not null, field text, funding text, deadline date,
 source text not null check(source like 'https://%'), checked_on date not null,
 requirements text not null, published boolean not null default false
);
alter table public.scholarships enable row level security;
revoke all on public.scholarships from public,anon,authenticated;
grant select,insert,update,delete on public.scholarships to authenticated;
create policy catalogue_read on public.scholarships for select to authenticated using(published);
create policy catalogue_manage on public.scholarships to authenticated using(public.member_role_now()='admin') with check(public.member_role_now()='admin');
insert into public.scholarships(title,degree,funding,source,checked_on,requirements,published) values(
'Erasmus Mundus Joint Masters','Master','Programme-specific scholarships','https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters','2026-12-05',
'A bachelor degree or a recognised equivalent is required. Final-year students must graduate before the master programme starts. Check the individual consortium for specific requirements and deadlines.',true);
create table public.preparation_tasks(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references public.profiles on delete cascade,
 title text not null check(length(trim(title)) between 1 and 250), done boolean not null default false,due date
);
alter table public.preparation_tasks enable row level security;
revoke all on public.preparation_tasks from public,anon,authenticated;
grant select,insert(title,due),update(done,title,due),delete on public.preparation_tasks to authenticated;
create policy own_tasks on public.preparation_tasks to authenticated using(user_id=auth.uid() and public.member_role_now()='student') with check(user_id=auth.uid() and public.member_role_now()='student');
