-- Supabase gives anon explicit defaults in addition to PUBLIC defaults.
revoke execute on function
  public.approve_task(uuid, integer),
  public.change_mentorship(uuid, text),
  public.member_role_now(),
  public.mentor_directory(),
  public.request_mentorship(uuid, text, smallint),
  public.resubmit_evidence(text)
from public, anon;

-- These functions run as triggers. They do not need to be exposed as RPCs.
revoke execute on function
  public.record_review(),
  public.register_member(),
  public.require_uploaded_evidence(),
  public.stamp_student_verification_decision()
from public, anon, authenticated;
