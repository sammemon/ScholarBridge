create table public.posts(id uuid primary key default gen_random_uuid(),author_id uuid not null default auth.uid() references public.profiles on delete cascade,title text not null check(length(trim(title)) between 1 and 160),body text not null check(length(trim(body)) between 1 and 6000),category text not null check(category in ('Resource','Scholarship experience','Application advice')),hidden boolean not null default false,created_at timestamptz not null default now());
alter table public.posts enable row level security;
revoke all on public.posts from public,anon,authenticated;
grant select,insert(title,body,category),update(hidden) on public.posts to authenticated;
create policy read_posts on public.posts for select to authenticated using(not hidden or public.member_role_now()='admin');
create policy mentor_publish on public.posts for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from public.mentor_applications where user_id=auth.uid() and status='approved'));
create policy moderate_posts on public.posts for update to authenticated using(public.member_role_now()='admin');
create table public.post_bookmarks(owner_id uuid not null default auth.uid() references public.profiles on delete cascade,post_id uuid not null references public.posts on delete cascade,primary key(owner_id,post_id));
alter table public.post_bookmarks enable row level security;
revoke all on public.post_bookmarks from public,anon,authenticated;
grant select,insert(post_id),delete on public.post_bookmarks to authenticated;
create policy own_bookmark on public.post_bookmarks to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and exists(select 1 from public.posts where id=post_id));
create table public.reports(id uuid primary key default gen_random_uuid(),reporter uuid not null default auth.uid() references public.profiles on delete cascade,post_id uuid not null references public.posts on delete cascade,reason text not null check(length(trim(reason)) between 1 and 1000),resolved boolean not null default false,unique(reporter,post_id));
alter table public.reports enable row level security;
revoke all on public.reports from public,anon,authenticated;
grant select,insert(post_id,reason),update(resolved) on public.reports to authenticated;
create policy submit_report on public.reports for insert to authenticated with check(reporter=auth.uid() and exists(select 1 from public.posts where id=post_id));
create policy see_reports on public.reports for select to authenticated using(reporter=auth.uid() or public.member_role_now()='admin');
create policy resolve_report on public.reports for update to authenticated using(public.member_role_now()='admin');
create function public.resubmit_evidence(new_path text) returns void language plpgsql security definer set search_path='' as $$
begin
 if split_part(new_path,'/',1)<>auth.uid()::text or not exists(select 1 from storage.objects where bucket_id='mentor-evidence' and name=new_path) then raise exception 'Evidence unavailable';end if;
 update public.mentor_applications set evidence_path=new_path,status='submitted',reviewer=null,reviewed_at=null,reason=null where user_id=auth.uid() and status='additional_information';
 if not found then raise exception 'Additional evidence not requested';end if;
end $$;
create or replace function public.record_review() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='submitted' and old.status='additional_information' and old.user_id=auth.uid() then return new;end if;
 if public.member_role_now() is distinct from 'admin' then raise exception 'Administrator review required';end if;
 new.reviewer=auth.uid();new.reviewed_at=now();
 insert into public.review_history(mentor_id,reviewer,status,reason,reviewed_at) values(new.user_id,new.reviewer,new.status,new.reason,new.reviewed_at);
 return new;
end $$;
revoke all on function public.resubmit_evidence(text) from public;
grant execute on function public.resubmit_evidence(text) to authenticated;
