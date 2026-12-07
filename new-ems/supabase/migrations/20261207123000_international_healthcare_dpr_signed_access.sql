-- Signed, consent-based access onboarding for the International Healthcare DPR.
-- Reuses the EMS local-session pattern. DIDit is intentionally not involved.

begin;

create table if not exists public.international_healthcare_dpr_agreement_versions (
  id uuid primary key default gen_random_uuid(),
  agreement_kind text not null check (agreement_kind in ('confidentiality','restricted_use')),
  version text not null,
  title text not null,
  body_text text not null check (length(body_text) between 500 and 50000),
  body_sha256 text not null check (body_sha256 ~ '^[0-9a-f]{64}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (agreement_kind, version)
);

create unique index if not exists international_healthcare_dpr_one_active_agreement
  on public.international_healthcare_dpr_agreement_versions(agreement_kind) where is_active;

create table if not exists public.international_healthcare_dpr_invitations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  mobile text not null check (length(regexp_replace(mobile,'\D','','g')) between 8 and 15),
  email text not null,
  designation text not null check (length(trim(designation)) between 2 and 160),
  access_level text not null check (access_level in ('viewer','contributor','admin')),
  can_print boolean not null default false,
  can_download boolean not null default false,
  access_expires_at timestamptz,
  invite_token_hash text not null unique check (invite_token_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending' check (status in ('pending','opened','active','revoked','expired','superseded')),
  invited_by uuid references public.app_users(id) on delete set null,
  invited_at timestamptz not null default now(),
  opened_at timestamptz,
  activated_at timestamptz,
  revoked_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists international_healthcare_dpr_invites_user_idx
  on public.international_healthcare_dpr_invitations(user_id, invited_at desc);

create table if not exists public.international_healthcare_dpr_acceptances (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.international_healthcare_dpr_invitations(id) on delete cascade,
  agreement_version_id uuid not null references public.international_healthcare_dpr_agreement_versions(id),
  agreement_kind text not null check (agreement_kind in ('confidentiality','restricted_use')),
  agreement_version text not null,
  agreement_sha256 text not null check (agreement_sha256 ~ '^[0-9a-f]{64}$'),
  typed_full_name text not null,
  signature_mime_type text not null default 'image/png' check (signature_mime_type = 'image/png'),
  signature_data bytea not null,
  signature_sha256 text not null check (signature_sha256 ~ '^[0-9a-f]{64}$'),
  signed_at timestamptz not null default clock_timestamp(),
  accepted_ip inet,
  user_agent text,
  unique (invitation_id, agreement_kind)
);

create table if not exists public.international_healthcare_dpr_identity_evidence (
  invitation_id uuid primary key references public.international_healthcare_dpr_invitations(id) on delete cascade,
  photo_mime_type text not null default 'image/jpeg' check (photo_mime_type = 'image/jpeg'),
  photo_data bytea not null,
  photo_sha256 text not null check (photo_sha256 ~ '^[0-9a-f]{64}$'),
  face_detected boolean not null,
  face_confidence numeric(5,4) not null check (face_confidence between 0.90 and 1),
  face_detector text not null,
  photo_consent_at timestamptz not null,
  location_consent_at timestamptz not null,
  latitude numeric(10,7) not null check (latitude between -90 and 90),
  longitude numeric(10,7) not null check (longitude between -180 and 180),
  location_accuracy_m numeric(12,2) not null check (location_accuracy_m >= 0),
  location_captured_at timestamptz not null,
  accepted_ip inet,
  user_agent text,
  device_id text,
  captured_at timestamptz not null default clock_timestamp()
);

create table if not exists public.international_healthcare_dpr_audit_events (
  id bigint generated always as identity primary key,
  invitation_id uuid references public.international_healthcare_dpr_invitations(id) on delete set null,
  actor_user_id uuid references public.app_users(id) on delete set null,
  event_type text not null,
  event_detail jsonb not null default '{}'::jsonb check (jsonb_typeof(event_detail) = 'object'),
  ip_address inet,
  user_agent text,
  occurred_at timestamptz not null default clock_timestamp()
);

create index if not exists international_healthcare_dpr_audit_recent_idx
  on public.international_healthcare_dpr_audit_events(occurred_at desc);

create or replace function public.international_healthcare_dpr_immutable_evidence()
returns trigger language plpgsql set search_path=public as $$
begin raise exception 'Signed DPR evidence is immutable'; end;
$$;

drop trigger if exists international_healthcare_dpr_acceptances_immutable on public.international_healthcare_dpr_acceptances;
create trigger international_healthcare_dpr_acceptances_immutable before update or delete
on public.international_healthcare_dpr_acceptances for each row execute function public.international_healthcare_dpr_immutable_evidence();
drop trigger if exists international_healthcare_dpr_identity_immutable on public.international_healthcare_dpr_identity_evidence;
create trigger international_healthcare_dpr_identity_immutable before update or delete
on public.international_healthcare_dpr_identity_evidence for each row execute function public.international_healthcare_dpr_immutable_evidence();
drop trigger if exists international_healthcare_dpr_audit_immutable on public.international_healthcare_dpr_audit_events;
create trigger international_healthcare_dpr_audit_immutable before update or delete
on public.international_healthcare_dpr_audit_events for each row execute function public.international_healthcare_dpr_immutable_evidence();

insert into public.international_healthcare_dpr_agreement_versions
  (agreement_kind,version,title,body_text,body_sha256,is_active)
values
('confidentiality','2026-12-07-v1','Confidentiality and DPR Access Agreement',
'1. Purpose and authorised access
This agreement governs access to the Varada Nexus International Healthcare Detailed Project Report, its workspaces, calculations, operating plans, hospital and market information, patient-operation designs, financial assumptions, templates, notes and related records (the “DPR”). Access is personal, role-restricted, revocable and granted solely for authorised work for Varada Nexus Private Limited.

2. Confidential information
Confidential Information includes every non-public part of the DPR and related company information, whether or not marked confidential, including strategy, pricing, budgets, margins, projections, hospital and vendor discussions, market research, patient or prospect information, operating procedures, software, credentials, screenshots, downloads, reports, notes, communications and derivatives.

3. User duties
The user shall use Confidential Information only for assigned duties; keep credentials and devices secure; apply need-to-know handling; use approved channels; promptly report any suspected loss or disclosure; and comply with assigned view, contribution, print and download permissions. The user shall not share accounts; disclose, forward, publish, sell or exploit information; upload it to unapproved cloud, AI or messaging services; make unauthorised screenshots, recordings or copies; remove watermarks; bypass controls; or retain material after access ends.

4. Personal and project information
Patient, prospect, employee, hospital and partner information must be processed only for documented authorised purposes and with applicable confidentiality, privacy and medical-information safeguards. The DPR is a planning system and does not replace clinical, legal, tax, regulatory or hospital advice.

5. Ownership and return
The DPR, its structure, content, calculations, source material, workflows and intellectual property remain owned by or licensed to Varada Nexus Private Limited. On request, role change or termination, the user shall stop access and return or securely delete every copy under the user’s control, subject to lawful retention requirements.

6. Monitoring and evidence
The user understands that login, entry, document access, edits, saves, downloads, administrative changes and signing evidence may be logged for security, compliance, investigation and audit. Identity evidence is collected only after a separate notice and consent and is not used for facial recognition.

7. Duration and remedies
Confidentiality, ownership, return/deletion, audit and lawful-remedy obligations survive suspension or termination for as long as the information remains confidential or applicable law requires. Unauthorised disclosure or misuse may cause irreparable harm; the Company may seek access suspension, recovery of loss, protective or injunctive relief and other remedies permitted by law.

8. Law, severability and review
This agreement is governed by Indian law and subject to competent courts at Rajamahendravaram, Andhra Pradesh, except where mandatory law requires otherwise. Invalid provisions are limited or severed to the minimum extent necessary. The user confirms adequate opportunity to read, ask questions and obtain independent advice before signing.',
encode(extensions.digest(convert_to('2026-12-07-v1:confidentiality','UTF8'),'sha256'),'hex'),true),
('restricted_use','2026-12-07-v1','Restricted Use, Conflict and Non-Solicitation Agreement',
'1. Limited in-engagement restriction
While the user has DPR access or is engaged on the International Healthcare project, the user shall not use the DPR, Company time, relationships, systems or Confidential Information to establish, assist or operate a competing medical-tourism or international-patient facilitation activity, divert an opportunity, or act in an undisclosed conflict of interest. Any actual or potential conflict must be disclosed promptly in writing.

2. No misuse after access ends
After access ends, the user remains prohibited from using or disclosing Varada Nexus trade secrets, confidential know-how, patient or prospect data, hospital or partner terms, pricing, strategies, software, templates or other protected information to compete, solicit, divert or benefit any person. This is a confidentiality and misuse restriction, not a blanket prohibition on lawful employment, profession, trade or business.

3. Non-solicitation and non-circumvention
To the maximum extent permitted by applicable law and for twelve months after access ends, the user shall not use relationships or information obtained through the DPR to solicit or divert an identified Varada Nexus patient, prospect, hospital, employee, consultant, vendor or channel partner with whom the user had material project contact; induce breach of an existing obligation; or circumvent Varada Nexus in a transaction introduced through the project. General advertising not targeted using Company information is not prohibited.

4. No ownership transfer
No licence or ownership is granted except the limited, non-transferable, revocable right to perform authorised DPR duties. Copying the DPR structure, calculations, templates, branding or operating system for another venture is prohibited except where applicable law expressly prevents restriction.

5. Reasonableness and lawful scope
The parties intend each restriction to protect legitimate confidential information, relationships and project integrity only. Nothing prohibits lawful work or waives a non-waivable right. Any restriction that is broader than applicable law permits shall be limited or severed while the remaining confidentiality, non-solicitation, non-circumvention, conflict and intellectual-property duties continue.

6. Remedies and jurisdiction
The Company may suspend access immediately and seek recovery, protective or injunctive relief and other lawful remedies for misuse, diversion or breach. Indian law applies and competent courts at Rajamahendravaram, Andhra Pradesh have jurisdiction, except where mandatory law requires otherwise.

7. Informed acceptance
The user confirms that the full agreement was displayed separately from the confidentiality agreement, that it was signed separately, and that the user had an opportunity to ask questions and obtain independent advice before accepting.',
encode(extensions.digest(convert_to('2026-12-07-v1:restricted_use','UTF8'),'sha256'),'hex'),true)
on conflict (agreement_kind,version) do nothing;

update public.international_healthcare_dpr_agreement_versions
set body_sha256=encode(extensions.digest(convert_to(body_text,'UTF8'),'sha256'),'hex')
where version='2026-12-07-v1';

alter table public.international_healthcare_dpr_agreement_versions enable row level security;
alter table public.international_healthcare_dpr_invitations enable row level security;
alter table public.international_healthcare_dpr_acceptances enable row level security;
alter table public.international_healthcare_dpr_identity_evidence enable row level security;
alter table public.international_healthcare_dpr_audit_events enable row level security;
revoke all on table public.international_healthcare_dpr_agreement_versions, public.international_healthcare_dpr_invitations,
  public.international_healthcare_dpr_acceptances, public.international_healthcare_dpr_identity_evidence,
  public.international_healthcare_dpr_audit_events from public, anon, authenticated;
grant all on table public.international_healthcare_dpr_agreement_versions, public.international_healthcare_dpr_invitations,
  public.international_healthcare_dpr_acceptances, public.international_healthcare_dpr_identity_evidence,
  public.international_healthcare_dpr_audit_events to service_role;

create or replace function public.international_healthcare_dpr_signed_api(
  p_session_token text,
  p_action text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare
  actor record; target_user record; invite public.international_healthcare_dpr_invitations%rowtype;
  agreement public.international_healthcare_dpr_agreement_versions%rowtype;
  actor_email text; is_admin boolean := false; raw_token text; token_hash text;
  headers jsonb := coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
  ip_text text; observed_ip inet; image_bytes bytea; signature_bytes bytea; accepted_count integer;
  kind text; device_id_value text; result jsonb;
begin
  select * into actor from public.ems_local_validate_session(p_session_token) limit 1;
  if actor.app_user_id is null then raise exception 'Invalid or expired DPR session' using errcode='28000'; end if;
  actor_email := lower(trim(actor.email));
  is_admin := actor_email in ('prudhvi@varadanexus.com','admin@varadanexus.com') or exists(
    select 1 from public.international_healthcare_dpr_access a where a.user_id=actor.app_user_id and a.access_level='admin' and (a.expires_at is null or a.expires_at>now()));
  ip_text := nullif(trim(split_part(coalesce(headers->>'cf-connecting-ip',headers->>'x-real-ip',headers->>'x-forwarded-for',''),',',1)),'');
  begin observed_ip := ip_text::inet; exception when others then observed_ip := null; end;

  if p_action='status' then
    if is_admin then return jsonb_build_object('onboarding_required',false); end if;
    select * into invite from public.international_healthcare_dpr_invitations i
      where i.user_id=actor.app_user_id and i.status in ('pending','opened') order by i.invited_at desc limit 1;
    if invite.id is null then return jsonb_build_object('onboarding_required',false); end if;
    if nullif(p_payload->>'invite_token','') is not null then
      token_hash := encode(digest(convert_to(p_payload->>'invite_token','UTF8'),'sha256'),'hex');
      if token_hash is distinct from invite.invite_token_hash then raise exception 'This invitation link is invalid or has been replaced' using errcode='28000'; end if;
    end if;
    if invite.status='pending' then update public.international_healthcare_dpr_invitations set status='opened',opened_at=clock_timestamp(),updated_at=now() where id=invite.id; end if;
    insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent)
      values(invite.id,actor.app_user_id,'invitation_opened',jsonb_build_object('email',actor.email),observed_ip,left(headers->>'user-agent',1000));
    return jsonb_build_object('onboarding_required',true,'invitation_id',invite.id,'full_name',invite.full_name,'email',invite.email,
      'mobile',invite.mobile,'designation',invite.designation,'accepted_kinds',coalesce((select jsonb_agg(a.agreement_kind) from public.international_healthcare_dpr_acceptances a where a.invitation_id=invite.id),'[]'::jsonb),
      'agreements',coalesce((select jsonb_agg(jsonb_build_object('kind',v.agreement_kind,'version',v.version,'title',v.title,'body',v.body_text,'sha256',v.body_sha256) order by case v.agreement_kind when 'confidentiality' then 1 else 2 end) from public.international_healthcare_dpr_agreement_versions v where v.is_active),'[]'::jsonb));
  end if;

  if p_action='accept_agreement' then
    select * into invite from public.international_healthcare_dpr_invitations i where i.user_id=actor.app_user_id and i.status in ('pending','opened') order by i.invited_at desc limit 1;
    if invite.id is null then raise exception 'No pending DPR invitation was found'; end if;
    kind := p_payload->>'agreement_kind';
    select * into agreement from public.international_healthcare_dpr_agreement_versions v where v.agreement_kind=kind and v.is_active limit 1;
    if agreement.id is null then raise exception 'The current agreement could not be loaded'; end if;
    if lower(trim(coalesce(p_payload->>'typed_full_name',''))) is distinct from lower(trim(invite.full_name)) then raise exception 'Type the invited full name exactly as shown'; end if;
    if coalesce((p_payload->>'confirmed')::boolean,false) is not true then raise exception 'Agreement confirmation is required'; end if;
    begin signature_bytes := decode(regexp_replace(coalesce(p_payload->>'signature_base64',''),'^data:image/png;base64,',''),'base64'); exception when others then raise exception 'Signature image is invalid'; end;
    if octet_length(signature_bytes) not between 300 and 500000 then raise exception 'Draw a clear signature before continuing'; end if;
    insert into public.international_healthcare_dpr_acceptances(invitation_id,agreement_version_id,agreement_kind,agreement_version,agreement_sha256,typed_full_name,signature_data,signature_sha256,accepted_ip,user_agent)
      values(invite.id,agreement.id,kind,agreement.version,agreement.body_sha256,trim(p_payload->>'typed_full_name'),signature_bytes,encode(digest(signature_bytes,'sha256'),'hex'),observed_ip,left(headers->>'user-agent',1000));
    insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent)
      values(invite.id,actor.app_user_id,'agreement_signed',jsonb_build_object('agreement_kind',kind,'version',agreement.version,'sha256',agreement.body_sha256),observed_ip,left(headers->>'user-agent',1000));
    return jsonb_build_object('ok',true,'signed_at',clock_timestamp());
  end if;

  if p_action='record_identity' then
    select * into invite from public.international_healthcare_dpr_invitations i where i.user_id=actor.app_user_id and i.status in ('pending','opened') order by i.invited_at desc limit 1;
    if invite.id is null then raise exception 'No pending DPR invitation was found'; end if;
    select count(*) into accepted_count from public.international_healthcare_dpr_acceptances a where a.invitation_id=invite.id;
    if accepted_count<>2 then raise exception 'Sign both agreements separately before identity confirmation'; end if;
    if coalesce((p_payload->>'photo_consent')::boolean,false) is not true or coalesce((p_payload->>'location_consent')::boolean,false) is not true then raise exception 'Photo and location consent are required for this protected access'; end if;
    if coalesce((p_payload->>'face_detected')::boolean,false) is not true or coalesce((p_payload->>'face_confidence')::numeric,0)<0.90 then raise exception 'A clear live face detection result above 90%% is required'; end if;
    begin image_bytes := decode(regexp_replace(coalesce(p_payload->>'photo_base64',''),'^data:image/jpeg;base64,',''),'base64'); exception when others then raise exception 'Live face image is invalid'; end;
    if octet_length(image_bytes) not between 1000 and 1500000 then raise exception 'Live face image must be between 1 KB and 1.5 MB'; end if;
    if (p_payload->>'latitude')::numeric not between -90 and 90 or (p_payload->>'longitude')::numeric not between -180 and 180 then raise exception 'Captured location is invalid'; end if;
    device_id_value := left(nullif(trim(coalesce(p_payload->>'device_id','')),''),120);
    insert into public.international_healthcare_dpr_identity_evidence(invitation_id,photo_data,photo_sha256,face_detected,face_confidence,face_detector,photo_consent_at,location_consent_at,latitude,longitude,location_accuracy_m,location_captured_at,accepted_ip,user_agent,device_id)
      values(invite.id,image_bytes,encode(digest(image_bytes,'sha256'),'hex'),true,(p_payload->>'face_confidence')::numeric,'MediaPipe FaceDetector blaze_face_short_range 0.10.35',clock_timestamp(),clock_timestamp(),(p_payload->>'latitude')::numeric,(p_payload->>'longitude')::numeric,coalesce((p_payload->>'location_accuracy_m')::numeric,0),coalesce((p_payload->>'location_captured_at')::timestamptz,clock_timestamp()),observed_ip,left(headers->>'user-agent',1000),device_id_value);
    insert into public.international_healthcare_dpr_access(user_id,access_level,can_print,can_download,expires_at,granted_by,updated_at)
      values(invite.user_id,invite.access_level,invite.can_print,invite.can_download,invite.access_expires_at,invite.invited_by,now())
      on conflict(user_id) do update set access_level=excluded.access_level,can_print=excluded.can_print,can_download=excluded.can_download,expires_at=excluded.expires_at,granted_by=excluded.granted_by,updated_at=now();
    update public.international_healthcare_dpr_invitations set status='active',activated_at=clock_timestamp(),updated_at=now() where id=invite.id;
    insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent)
      values(invite.id,actor.app_user_id,'access_activated',jsonb_build_object('access_level',invite.access_level,'face_confidence',(p_payload->>'face_confidence')::numeric,'location_accuracy_m',coalesce((p_payload->>'location_accuracy_m')::numeric,0)),observed_ip,left(headers->>'user-agent',1000));
    return jsonb_build_object('ok',true,'activated_at',clock_timestamp());
  end if;

  if p_action='log_event' then
    if coalesce(p_payload->>'event_type','') not in ('session_entry','document_open','document_close','state_save','print_requested','download_requested') then raise exception 'Unsupported audit event'; end if;
    select * into invite from public.international_healthcare_dpr_invitations i where i.user_id=actor.app_user_id and i.status='active' order by i.activated_at desc limit 1;
    insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent)
      values(invite.id,actor.app_user_id,p_payload->>'event_type',coalesce(p_payload->'detail','{}'::jsonb),observed_ip,left(headers->>'user-agent',1000));
    return jsonb_build_object('ok',true);
  end if;

  if not is_admin then raise exception 'DPR administrator access required' using errcode='42501'; end if;

  if p_action='create_invite' then
    select * into target_user from public.app_users au where lower(trim(au.email))=lower(trim(p_payload->>'email')) and au.status='active' and coalesce(au.is_locked,false)=false and au.deleted_at is null limit 1;
    if target_user.id is null then raise exception 'No active EMS user exists for that email'; end if;
    if lower(trim(target_user.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then raise exception 'Protected administrators do not require invitation agreements'; end if;
    if lower(trim(coalesce(p_payload->>'full_name','')))<>lower(trim(coalesce(target_user.display_name,''))) then raise exception 'Name must match the active EMS user profile'; end if;
    if regexp_replace(coalesce(p_payload->>'mobile',''),'\D','','g')<>regexp_replace(coalesce(target_user.phone,''),'\D','','g') then raise exception 'Mobile number must match the active EMS user profile'; end if;
    if length(trim(coalesce(p_payload->>'designation','')))<2 then raise exception 'Designation is required'; end if;
    if coalesce(p_payload->>'access_level','') not in ('viewer','contributor','admin') then raise exception 'Invalid DPR access level'; end if;
    update public.international_healthcare_dpr_invitations set status='superseded',updated_at=now() where user_id=target_user.id and status in ('pending','opened');
    delete from public.international_healthcare_dpr_access where user_id=target_user.id;
    raw_token := encode(gen_random_bytes(24),'hex'); token_hash := encode(digest(convert_to(raw_token,'UTF8'),'sha256'),'hex');
    insert into public.international_healthcare_dpr_invitations(user_id,full_name,mobile,email,designation,access_level,can_print,can_download,access_expires_at,invite_token_hash,invited_by)
      values(target_user.id,trim(p_payload->>'full_name'),trim(p_payload->>'mobile'),lower(trim(p_payload->>'email')),trim(p_payload->>'designation'),p_payload->>'access_level',coalesce((p_payload->>'can_print')::boolean,false),coalesce((p_payload->>'can_download')::boolean,false),nullif(p_payload->>'expires_at','')::timestamptz,token_hash,actor.app_user_id)
      returning * into invite;
    insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent)
      values(invite.id,actor.app_user_id,'invitation_created',jsonb_build_object('email',invite.email,'designation',invite.designation,'access_level',invite.access_level),observed_ip,left(headers->>'user-agent',1000));
    return jsonb_build_object('ok',true,'invitation_id',invite.id,'invite_token',raw_token,'email',invite.email,'status',invite.status);
  elsif p_action='list_access' then
    return coalesce((select jsonb_agg(row_data order by lower(row_data->>'email')) from (
      select jsonb_build_object('invitation_id',i.id,'email',i.email,'full_name',i.full_name,'mobile',i.mobile,'designation',i.designation,'access_level',i.access_level,'can_print',i.can_print,'can_download',i.can_download,'expires_at',i.access_expires_at,'status',i.status,'invited_at',i.invited_at,'opened_at',i.opened_at,'activated_at',i.activated_at,
        'confidentiality_signed_at',(select a.signed_at from public.international_healthcare_dpr_acceptances a where a.invitation_id=i.id and a.agreement_kind='confidentiality'),
        'restricted_use_signed_at',(select a.signed_at from public.international_healthcare_dpr_acceptances a where a.invitation_id=i.id and a.agreement_kind='restricted_use'),
        'identity_captured_at',(select e.captured_at from public.international_healthcare_dpr_identity_evidence e where e.invitation_id=i.id),
        'protected_admin',false) row_data from public.international_healthcare_dpr_invitations i where i.status<>'superseded'
      union all
      select jsonb_build_object('email',au.email,'full_name',au.display_name,'mobile',au.phone,'designation','Protected DPR administrator','access_level','admin','can_print',true,'can_download',true,'status','active','protected_admin',true) from public.app_users au where lower(trim(au.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') and au.deleted_at is null
    ) q),'[]'::jsonb);
  elsif p_action='get_evidence' then
    select * into invite from public.international_healthcare_dpr_invitations where id=(p_payload->>'invitation_id')::uuid;
    if invite.id is null then raise exception 'Invitation not found'; end if;
    return jsonb_build_object('invitation',to_jsonb(invite)-'invite_token_hash','photo',coalesce((select 'data:image/jpeg;base64,'||encode(e.photo_data,'base64') from public.international_healthcare_dpr_identity_evidence e where e.invitation_id=invite.id),null),
      'identity',coalesce((select to_jsonb(e)-'photo_data' from public.international_healthcare_dpr_identity_evidence e where e.invitation_id=invite.id),'{}'::jsonb),
      'acceptances',coalesce((select jsonb_agg((to_jsonb(a)-'signature_data')||jsonb_build_object('signature','data:image/png;base64,'||encode(a.signature_data,'base64')) order by a.signed_at) from public.international_healthcare_dpr_acceptances a where a.invitation_id=invite.id),'[]'::jsonb),
      'events',coalesce((select jsonb_agg(to_jsonb(ev) order by ev.occurred_at desc) from (select * from public.international_healthcare_dpr_audit_events where invitation_id=invite.id order by occurred_at desc limit 200) ev),'[]'::jsonb));
  elsif p_action='revoke_invite' then
    select * into invite from public.international_healthcare_dpr_invitations where id=(p_payload->>'invitation_id')::uuid;
    if invite.id is null then raise exception 'Invitation not found'; end if;
    update public.international_healthcare_dpr_invitations set status='revoked',revoked_at=clock_timestamp(),updated_at=now() where id=invite.id;
    delete from public.international_healthcare_dpr_access where user_id=invite.user_id;
    insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent) values(invite.id,actor.app_user_id,'access_revoked','{}'::jsonb,observed_ip,left(headers->>'user-agent',1000));
    return jsonb_build_object('ok',true);
  end if;
  raise exception 'Unknown signed DPR action';
end;
$$;

revoke all on function public.international_healthcare_dpr_signed_api(text,text,jsonb) from public;
grant execute on function public.international_healthcare_dpr_signed_api(text,text,jsonb) to anon,authenticated,service_role;

comment on table public.international_healthcare_dpr_identity_evidence is 'Consent-based live face detection photo and location evidence. Not face recognition. Admin-only through the signed DPR API.';
comment on table public.international_healthcare_dpr_audit_events is 'Append-only administrator evidence log for DPR invitations, signatures, identity confirmation and access events.';
notify pgrst,'reload schema';
commit;
