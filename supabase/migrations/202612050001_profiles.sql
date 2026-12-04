create type public.member_role as enum ('student','mentor','admin');
create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 role public.member_role not null,
 full_name text not null check (length(full_name) between 1 and 160),
 created_at timestamptz not null default now()
);
create function public.register_member() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id, role, full_name) values (
 new.id, case when new.raw_user_meta_data->>'role' = 'mentor' then 'mentor'::public.member_role else 'student'::public.member_role end,
 left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),'Member'),160));
 return new;
end $$;
create trigger member_signup after insert on auth.users for each row execute function public.register_member();
create function public.member_role_now() returns public.member_role language sql stable security definer set search_path = '' as $$
 select role from public.profiles where id = (select auth.uid())
$$;
revoke all on function public.member_role_now() from public;
grant execute on function public.member_role_now() to authenticated;
alter table public.profiles enable row level security;
revoke all on public.profiles from public,anon,authenticated;
grant select,update(full_name) on public.profiles to authenticated;
create policy read_identity on public.profiles for select to authenticated using(id=auth.uid() or public.member_role_now()='admin');
create policy edit_identity on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create table public.academic_profiles(
 user_id uuid primary key references public.profiles on delete cascade,
 details jsonb not null default '{}' check(jsonb_typeof(details)='object' and octet_length(details::text)<=32000),
 step integer not null default 0 check(step between 0 and 4),
 complete boolean not null default false
);
alter table public.academic_profiles enable row level security;
revoke all on public.academic_profiles from public,anon,authenticated;
grant select,insert,update on public.academic_profiles to authenticated;
create policy own_academics on public.academic_profiles to authenticated using(user_id=auth.uid() and public.member_role_now()='student') with check(user_id=auth.uid() and public.member_role_now()='student');
create table public.mentor_applications(
 user_id uuid primary key references public.profiles on delete cascade,
 biography text not null check(length(biography) between 1 and 3000),
 scholarship text not null check(length(scholarship) between 1 and 200),
 evidence_path text not null check(split_part(evidence_path,'/',1)=user_id::text),
 status text not null default 'submitted' check(status in ('submitted','under_review','additional_information','approved','rejected','suspended')),
 reviewer uuid references public.profiles, reviewed_at timestamptz, reason text
);
alter table public.mentor_applications enable row level security;
revoke all on public.mentor_applications from public,anon,authenticated;
grant select,insert(user_id,biography,scholarship,evidence_path),update(status,reviewer,reviewed_at,reason) on public.mentor_applications to authenticated;
create policy apply on public.mentor_applications for insert to authenticated with check(user_id=auth.uid() and public.member_role_now()='mentor');
create policy see_application on public.mentor_applications for select to authenticated using(user_id=auth.uid() or public.member_role_now()='admin');
create policy review on public.mentor_applications for update to authenticated using(public.member_role_now()='admin') with check(public.member_role_now()='admin' and reviewer=auth.uid());
create table public.review_history(
 id bigint generated always as identity primary key, mentor_id uuid not null references public.profiles on delete cascade,
 reviewer uuid not null references public.profiles, status text not null, reason text, reviewed_at timestamptz not null
);
alter table public.review_history enable row level security;
revoke all on public.review_history from public,anon,authenticated;
grant select on public.review_history to authenticated;
create policy read_history on public.review_history for select to authenticated using(public.member_role_now()='admin' or mentor_id=auth.uid());
create function public.record_review() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.reviewer=auth.uid();
 new.reviewed_at=now();
 insert into public.review_history(mentor_id,reviewer,status,reason,reviewed_at) values(new.user_id,new.reviewer,new.status,new.reason,new.reviewed_at);
 return new;
end $$;
create trigger review_log before update on public.mentor_applications for each row execute function public.record_review();
