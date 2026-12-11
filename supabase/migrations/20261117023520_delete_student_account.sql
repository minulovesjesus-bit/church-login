-- A narrow backend-only capability is required because app_backend must not
-- receive general DELETE access to Supabase's auth schema.
create function app.delete_student_account(target_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := auth.uid();
  removed_scans bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(1256784321);
  if actor_user_id is null or not exists (
    select 1 from app.staff_memberships
    where user_id = actor_user_id and role = 'admin'
  ) then
    return 'forbidden';
  end if;
  if actor_user_id = target_user_id or exists (
    select 1 from app.staff_memberships where user_id = target_user_id
  ) then
    return 'protected';
  end if;

  perform 1 from auth.users where id = target_user_id for update;
  if not found then return 'not_found'; end if;
  perform 1 from app.student_profiles where user_id = target_user_id for update;
  if not found then return 'not_found'; end if;

  delete from app.attendance_scans where student_id = target_user_id;
  get diagnostics removed_scans = row_count;
  delete from app.teacher_applications where user_id = target_user_id;
  -- Preserve administrative audit history without retaining an actor FK to
  -- the removed account. Any other historical staff references fail closed.
  update app.audit_logs set actor_id = null where actor_id = target_user_id;
  delete from app.student_profiles where user_id = target_user_id;
  delete from auth.users where id = target_user_id;
  -- auth.users cascades to user_profiles, identities and login sessions.
  insert into app.audit_logs(actor_id, action, target_type, target_id, details)
  values (actor_user_id, 'student.account_deleted', 'student_profile',
    target_user_id::text, pg_catalog.jsonb_build_object('attendance_records_deleted', removed_scans));
  return 'deleted';
exception when foreign_key_violation then
  -- The entire function body is rolled back, including attendance deletion.
  return 'protected';
end;
$$;

revoke all on function app.delete_student_account(uuid) from public, anon, authenticated;
grant execute on function app.delete_student_account(uuid) to app_backend;
