-- Replace mouse-drawn agreement signatures with typed-name electronic acceptance.
-- The final execution evidence remains the consented live picture, server-observed
-- IP address and time, and device location.

begin;

alter table public.international_healthcare_dpr_acceptances
  add column if not exists signature_method text not null default 'drawn_signature';

alter table public.international_healthcare_dpr_acceptances
  drop constraint if exists international_healthcare_dpr_acceptan_signature_mime_type_check;

alter table public.international_healthcare_dpr_acceptances
  alter column signature_mime_type set default 'text/plain;charset=utf-8';

alter table public.international_healthcare_dpr_acceptances
  add constraint international_healthcare_dpr_acceptances_signature_method_check
  check (signature_method in ('drawn_signature','typed_name'));

alter table public.international_healthcare_dpr_acceptances
  add constraint international_healthcare_dpr_acceptances_signature_payload_check
  check (
    (signature_method='drawn_signature' and signature_mime_type='image/png') or
    (signature_method='typed_name' and signature_mime_type='text/plain;charset=utf-8')
  );

-- Preserve v2 immutably and publish a new version that accurately describes the
-- typed-name signature and the final picture/IP/time/location evidence.
with revised as (
  select agreement_kind,
    '2026-12-08-v3'::text version,
    title,
    replace(
      replace(
        replace(
          body_text,
          'typed full name, separately drawn signature, affirmative checkbox, authenticated session, server timestamp, agreement version and cryptographic hashes',
          'typed full name adopted as the User’s electronic signature, affirmative checkbox, authenticated session, server timestamp, agreement version and cryptographic hashes, together with the separately consented live picture, server-observed IP address and device location captured before access activation'
        ),
        'This record is evidence of assent; the system does not represent that the drawn signature is a government-issued digital-signature certificate or Aadhaar eSign.',
        'This record is evidence of assent; the system does not represent that typed-name acceptance is a government-issued digital-signature certificate or Aadhaar eSign.'
      ),
      'typed full name, drawn signature, affirmative confirmation, authenticated session, server timestamp, version and cryptographic hashes',
      'typed full name adopted as the User’s electronic signature, affirmative confirmation, authenticated session, server timestamp, version and cryptographic hashes, together with the separately consented live picture, server-observed IP address and device location captured before access activation'
    ) body_text
  from public.international_healthcare_dpr_agreement_versions
  where is_active
)
insert into public.international_healthcare_dpr_agreement_versions
  (agreement_kind,version,title,body_text,body_sha256,is_active)
select agreement_kind,version,title,body_text,
  encode(extensions.digest(convert_to(body_text,'UTF8'),'sha256'),'hex'),false
from revised;

update public.international_healthcare_dpr_agreement_versions
set is_active=false
where is_active;

update public.international_healthcare_dpr_agreement_versions
set is_active=true
where version='2026-12-08-v3';

do $migration$
declare
  function_ddl text;
  old_acceptance text := $old$
    begin signature_bytes := decode(regexp_replace(coalesce(p_payload->>'signature_base64',''),'^data:image/png;base64,',''),'base64'); exception when others then raise exception 'Signature image is invalid'; end;
    if octet_length(signature_bytes) not between 300 and 500000 then raise exception 'Draw a clear signature before continuing'; end if;
    insert into public.international_healthcare_dpr_acceptances(invitation_id,agreement_version_id,agreement_kind,agreement_version,agreement_sha256,typed_full_name,signature_data,signature_sha256,accepted_ip,user_agent)
      values(invite.id,agreement.id,kind,agreement.version,agreement.body_sha256,trim(p_payload->>'typed_full_name'),signature_bytes,encode(digest(signature_bytes,'sha256'),'hex'),observed_ip,left(headers->>'user-agent',1000));
    insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent)
      values(invite.id,actor.app_user_id,'agreement_signed',jsonb_build_object('agreement_kind',kind,'version',agreement.version,'sha256',agreement.body_sha256),observed_ip,left(headers->>'user-agent',1000));
$old$;
  new_acceptance text := $new$
    if coalesce(nullif(p_payload->>'signature_method',''),'typed_name') <> 'typed_name' then raise exception 'Typed-name electronic signature is required'; end if;
    signature_bytes := convert_to(trim(p_payload->>'typed_full_name'),'UTF8');
    if octet_length(signature_bytes) not between 2 and 320 then raise exception 'Type the invited full name exactly as shown'; end if;
    insert into public.international_healthcare_dpr_acceptances(invitation_id,agreement_version_id,agreement_kind,agreement_version,agreement_sha256,typed_full_name,signature_mime_type,signature_method,signature_data,signature_sha256,accepted_ip,user_agent)
      values(invite.id,agreement.id,kind,agreement.version,agreement.body_sha256,trim(p_payload->>'typed_full_name'),'text/plain;charset=utf-8','typed_name',signature_bytes,encode(digest(signature_bytes,'sha256'),'hex'),observed_ip,left(headers->>'user-agent',1000));
    insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent)
      values(invite.id,actor.app_user_id,'agreement_signed',jsonb_build_object('agreement_kind',kind,'version',agreement.version,'sha256',agreement.body_sha256,'signature_method','typed_name'),observed_ip,left(headers->>'user-agent',1000));
$new$;
begin
  select pg_get_functiondef('public.international_healthcare_dpr_signed_api(text,text,jsonb)'::regprocedure)
  into function_ddl;
  if strpos(function_ddl,old_acceptance)=0 then
    raise exception 'Expected drawn-signature acceptance block was not found';
  end if;
  function_ddl := replace(function_ddl,old_acceptance,new_acceptance);
  execute function_ddl;
end;
$migration$;

revoke all on function public.international_healthcare_dpr_signed_api(text,text,jsonb) from public;
grant execute on function public.international_healthcare_dpr_signed_api(text,text,jsonb) to anon,authenticated,service_role;

-- The previous invitation already contains one v2 acceptance. Preserve that
-- append-only evidence and issue a fresh v3 invitation for consistent signing.
update public.international_healthcare_dpr_invitations i
set status='superseded',updated_at=clock_timestamp()
from public.app_users u
where i.user_id=u.id
  and lower(trim(u.email))='prudhvi@varadanexus.com'
  and i.status in ('pending','opened');

with prudhvi as (
  select id,display_name,phone,lower(trim(email)) email
  from public.app_users
  where lower(trim(email))='prudhvi@varadanexus.com'
    and status='active'
    and coalesce(is_locked,false)=false
    and deleted_at is null
  limit 1
), created as (
  insert into public.international_healthcare_dpr_invitations
    (user_id,full_name,mobile,email,designation,access_level,can_print,can_download,
     access_expires_at,invite_token_hash,invited_by,status)
  select id,trim(display_name),trim(phone),email,'Founder & Chairman','admin',true,true,
    null,encode(extensions.digest(extensions.gen_random_bytes(32),'sha256'),'hex'),null,'pending'
  from prudhvi
  returning id,user_id,email,designation,access_level
)
insert into public.international_healthcare_dpr_audit_events
  (invitation_id,actor_user_id,event_type,event_detail)
select id,null,'agreement_reacceptance_required',
  jsonb_build_object('email',email,'designation',designation,'access_level',access_level,
    'agreement_version','2026-12-08-v3','signature_method','typed_name',
    'execution_evidence',jsonb_build_array('live_picture','server_ip','server_time','device_location'),
    'source','typed_name_rollout')
from created;

notify pgrst,'reload schema';
commit;
