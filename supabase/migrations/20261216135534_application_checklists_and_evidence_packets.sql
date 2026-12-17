alter table public.scholarship_applications
  add column preparation_checklist text[] not null default '{}'::text[],
  add constraint scholarship_checklist_items check (
    cardinality(preparation_checklist) <= 6 and array_position(preparation_checklist, null) is null
    and preparation_checklist <@ array['requirements','academic','tests','references','statement','submission']::text[]
  );
grant update (preparation_checklist) on public.scholarship_applications to authenticated;

create function public.set_application_checklist_item(application_id uuid, item text, completed boolean)
returns text[] language plpgsql security invoker set search_path = '' as $$
declare updated text[];
begin
  if item is null or completed is null or not (item = any(array['requirements','academic','tests','references','statement','submission'])) then
    raise exception 'Unknown application checklist item';
  end if;
  update public.scholarship_applications
  set preparation_checklist = case when completed
    then array_append(array_remove(preparation_checklist, item), item)
    else array_remove(preparation_checklist, item) end
  where scholarship_id = application_id and user_id = (select auth.uid())
  returning preparation_checklist into updated;
  if not found then raise exception 'Saved application is unavailable'; end if;
  return updated;
end $$;
revoke all on function public.set_application_checklist_item(uuid,text,boolean) from public,anon;
grant execute on function public.set_application_checklist_item(uuid,text,boolean) to authenticated;

alter table public.student_verifications add column verification_packet jsonb;
alter table public.mentor_applications add column verification_packet jsonb;
grant insert (verification_packet) on public.student_verifications, public.mentor_applications to authenticated;

create schema if not exists private;
create function private.validate_evidence_packet()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  packet jsonb := new.verification_packet;
  student boolean := tg_table_name = 'student_verifications';
  bucket text := case when student then 'student-evidence' else 'mentor-evidence' end;
  required_paths text[];
  path text;
  grade_status text;
  scale numeric;
begin
  if packet is null then
    if tg_op = 'UPDATE' and new.status = 'approved' and old.status <> 'approved' then
      raise exception 'Request a complete evidence packet before approval';
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.verification_packet is not distinct from old.verification_packet
       and new.evidence_path is not distinct from old.evidence_path
       and (new.status <> 'approved' or old.status = 'approved') then
      return new;
    end if;
  end if;
  if jsonb_typeof(packet) is distinct from 'object' or octet_length(packet::text) > 4096 then
    raise exception 'Invalid verification packet';
  end if;
  if packet - array['institution','student_number','term','grade_status','scale','sgpa','cgpa','identity_path','record_path'] <> '{}'::jsonb
    or length(trim(coalesce(packet->>'institution',''))) not between 1 and 200
    or length(trim(coalesce(packet->>'student_number',''))) not between 1 and 80
    or length(trim(coalesce(packet->>'term',''))) not between 1 and 80 then
    raise exception 'Institution, student number and academic term are required';
  end if;
  if student and to_jsonb(new)->>'institution' is distinct from packet->>'institution' then
    raise exception 'The packet must name the institution in the application';
  end if;
  grade_status := packet->>'grade_status';
  if grade_status = 'reported' then
    if jsonb_typeof(packet->'scale') is distinct from 'number'
      or jsonb_typeof(packet->'sgpa') is distinct from 'number'
      or jsonb_typeof(packet->'cgpa') is distinct from 'number' then
      raise exception 'Enter the semester GPA, cumulative GPA and scale';
    end if;
    scale := (packet->>'scale')::numeric;
    if scale <= 0 or scale > 100 or (packet->>'sgpa')::numeric not between 0 and scale
      or (packet->>'cgpa')::numeric not between 0 and scale then
      raise exception 'The grades must be within the declared scale';
    end if;
  elsif grade_status is null or grade_status not in ('pending', 'non_gpa') or packet ?| array['scale','sgpa','cgpa'] then
    raise exception 'Choose the grade status shown on your academic record';
  end if;

  required_paths := array[packet->>'identity_path', packet->>'record_path'];
  if student then
    if new.evidence_path is distinct from packet->>'record_path' then
      raise exception 'The academic record must match the main student evidence';
    end if;
  else
    required_paths := array_append(required_paths, new.evidence_path);
  end if;
  if (select count(distinct value) from unnest(required_paths) as value) <> cardinality(required_paths) then
    raise exception 'Upload a separate file for each evidence requirement';
  end if;
  foreach path in array required_paths loop
    if length(path) > 250 or split_part(path, '/', 1) <> new.user_id::text or not exists (
      select 1 from storage.objects o where o.bucket_id = bucket and o.name = path
    ) then raise exception 'One or more private evidence files are unavailable'; end if;
  end loop;
  return new;
end $$;
revoke all on function private.validate_evidence_packet() from public,anon,authenticated;
create trigger evidence_packet_check before insert or update on public.student_verifications
  for each row execute function private.validate_evidence_packet();
create trigger evidence_packet_check before insert or update on public.mentor_applications
  for each row execute function private.validate_evidence_packet();

create function public.resubmit_mentor_packet(new_path text, packet jsonb, details jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.member_role_now() is distinct from 'mentor' or packet is null then
    raise exception 'A complete mentor evidence packet is required';
  end if;
  update public.mentor_applications set
    evidence_path = new_path, verification_packet = packet, onboarding_details = details,
    biography = details->>'Professional biography', scholarship = details->>'Scholarship received',
    status = 'submitted', reviewer = null, reviewed_at = null, reason = null
  where user_id = auth.uid() and status = 'additional_information';
  if not found then raise exception 'Additional evidence was not requested'; end if;
end $$;
revoke all on function public.resubmit_mentor_packet(text,jsonb,jsonb) from public,anon;
grant execute on function public.resubmit_mentor_packet(text,jsonb,jsonb) to authenticated;
