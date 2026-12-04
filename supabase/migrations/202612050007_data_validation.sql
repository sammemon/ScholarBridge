create function public.valid_matching_traits(traits jsonb) returns boolean
language sql immutable strict set search_path='' as $$
 select jsonb_typeof(traits)='object' and not exists (
   select 1 from jsonb_each(case when jsonb_typeof(traits)='object' then traits else '{}'::jsonb end) t
   where t.key not in ('scholarship','field','country','degree','assistance','availability','language')
     or jsonb_typeof(t.value)<>'array'
     or jsonb_path_exists(t.value,'$[*] ? (@.type() != "string")')
 )
$$;
alter table public.mentor_offers add constraint valid_traits check(public.valid_matching_traits(traits));
alter table public.academic_profiles add constraint text_fields check(not jsonb_path_exists(details,'$.* ? (@.type() != "string")'));
alter table public.mentor_applications add constraint review_reason_required check(status='submitted' or length(trim(coalesce(reason,''))) between 1 and 3000);
create function public.require_uploaded_evidence() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists (select 1 from storage.objects where bucket_id='mentor-evidence' and name=new.evidence_path) then
   raise exception 'Upload evidence before submitting an application';
 end if;
 return new;
end $$;
create trigger evidence_required before insert on public.mentor_applications for each row execute function public.require_uploaded_evidence();
