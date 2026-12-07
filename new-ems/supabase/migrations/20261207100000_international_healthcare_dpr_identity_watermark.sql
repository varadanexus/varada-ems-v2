-- Returns only the current validated DPR user's own identity for visible
-- screenshot/print watermarking. This continues to use the opaque local EMS
-- session and does not introduce Supabase Auth.
create or replace function public.international_healthcare_dpr_identity(
  p_session_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  actor record;
  identity_row record;
begin
  select *
    into actor
  from public.ems_local_validate_session(p_session_token)
  limit 1;

  if actor.app_user_id is null then
    raise exception 'Invalid or expired DPR session' using errcode = '28000';
  end if;

  select
    coalesce(nullif(btrim(u.display_name), ''), nullif(btrim(actor.display_name), ''), 'Authorised user') as display_name,
    coalesce(nullif(lower(btrim(u.email)), ''), nullif(lower(btrim(actor.email)), '')) as email,
    coalesce(nullif(btrim(u.phone), ''), '') as phone
  into identity_row
  from public.app_users u
  where u.id = actor.app_user_id
    and u.deleted_at is null
  limit 1;

  if identity_row.email is null then
    raise exception 'DPR user identity is unavailable' using errcode = '28000';
  end if;

  return jsonb_build_object(
    'display_name', identity_row.display_name,
    'email', identity_row.email,
    'phone', identity_row.phone
  );
end;
$$;

revoke all on function public.international_healthcare_dpr_identity(text) from public;
grant execute on function public.international_healthcare_dpr_identity(text) to anon, authenticated, service_role;

