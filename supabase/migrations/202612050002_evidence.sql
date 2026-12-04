insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('mentor-evidence','mentor-evidence',false,5242880,array['application/pdf','image/jpeg','image/png']);
create policy evidence_upload on storage.objects for insert to authenticated with check(
 bucket_id='mentor-evidence' and (storage.foldername(name))[1]=auth.uid()::text and public.member_role_now()='mentor');
create policy evidence_read on storage.objects for select to authenticated using(
 bucket_id='mentor-evidence' and ((storage.foldername(name))[1]=auth.uid()::text or public.member_role_now()='admin'));
