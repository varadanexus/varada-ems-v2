-- Standalone DPR invitations and accounts.
-- Invited DPR users are intentionally separate from EMS app_users.

begin;

create table if not exists public.international_healthcare_dpr_accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  mobile text not null,
  full_name text not null,
  designation text not null,
  status text not null default 'invited' check (status in ('invited','active','suspended','revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(trim(full_name)) between 2 and 160),
  check (length(regexp_replace(mobile,'\D','','g')) between 8 and 15)
);
create unique index if not exists international_healthcare_dpr_accounts_email_uidx
  on public.international_healthcare_dpr_accounts(lower(trim(email)));
create unique index if not exists international_healthcare_dpr_accounts_mobile_uidx
  on public.international_healthcare_dpr_accounts(regexp_replace(mobile,'\D','','g'));

create table if not exists public.international_healthcare_dpr_account_credentials (
  account_id uuid primary key references public.international_healthcare_dpr_accounts(id) on delete cascade,
  password_hash text not null,
  must_change_password boolean not null default true,
  password_changed_at timestamptz,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.international_healthcare_dpr_account_sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.international_healthcare_dpr_accounts(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists international_healthcare_dpr_account_sessions_active_idx
  on public.international_healthcare_dpr_account_sessions(account_id,expires_at desc) where revoked_at is null;

create table if not exists public.international_healthcare_dpr_account_access (
  account_id uuid primary key references public.international_healthcare_dpr_accounts(id) on delete cascade,
  access_level text not null check (access_level in ('viewer','contributor','admin')),
  can_print boolean not null default false,
  can_download boolean not null default false,
  expires_at timestamptz,
  granted_by uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.international_healthcare_dpr_account_state (
  document_slug text not null references public.international_healthcare_dpr_documents(slug) on delete cascade,
  account_id uuid not null references public.international_healthcare_dpr_accounts(id) on delete cascade,
  model jsonb not null default '{}'::jsonb check (jsonb_typeof(model)='object'),
  tracker jsonb not null default '{}'::jsonb check (jsonb_typeof(tracker)='object'),
  updated_at timestamptz not null default now(),
  primary key(document_slug,account_id)
);

alter table public.international_healthcare_dpr_invitations alter column user_id drop not null;
alter table public.international_healthcare_dpr_invitations
  add column if not exists dpr_account_id uuid references public.international_healthcare_dpr_accounts(id) on delete cascade;
create index if not exists international_healthcare_dpr_invites_account_idx
  on public.international_healthcare_dpr_invitations(dpr_account_id,invited_at desc);
alter table public.international_healthcare_dpr_audit_events
  add column if not exists actor_dpr_account_id uuid references public.international_healthcare_dpr_accounts(id) on delete set null;

alter table public.international_healthcare_dpr_accounts enable row level security;
alter table public.international_healthcare_dpr_account_credentials enable row level security;
alter table public.international_healthcare_dpr_account_sessions enable row level security;
alter table public.international_healthcare_dpr_account_access enable row level security;
alter table public.international_healthcare_dpr_account_state enable row level security;
revoke all on table public.international_healthcare_dpr_accounts,public.international_healthcare_dpr_account_credentials,
  public.international_healthcare_dpr_account_sessions,public.international_healthcare_dpr_account_access,
  public.international_healthcare_dpr_account_state from public,anon,authenticated;
grant all on table public.international_healthcare_dpr_accounts,public.international_healthcare_dpr_account_credentials,
  public.international_healthcare_dpr_account_sessions,public.international_healthcare_dpr_account_access,
  public.international_healthcare_dpr_account_state to service_role;

create or replace function public.international_healthcare_dpr_validate_account_session(p_session_token text)
returns table(account_id uuid,email text,display_name text,phone text,designation text,must_change_password boolean)
language plpgsql security definer set search_path=public,extensions as $$
declare token_hash_value text;
begin
  if nullif(trim(coalesce(p_session_token,'')),'') is null then return; end if;
  token_hash_value:=encode(digest(convert_to(p_session_token,'UTF8'),'sha256'),'hex');
  return query
  select a.id,a.email,a.full_name,a.mobile,a.designation,c.must_change_password
  from public.international_healthcare_dpr_account_sessions s
  join public.international_healthcare_dpr_accounts a on a.id=s.account_id
  join public.international_healthcare_dpr_account_credentials c on c.account_id=a.id
  where s.token_hash=token_hash_value and s.revoked_at is null and s.expires_at>now() and a.status in ('invited','active')
  limit 1;
  update public.international_healthcare_dpr_account_sessions set last_seen_at=now() where token_hash=token_hash_value;
end;
$$;

create or replace function public.international_healthcare_dpr_account_login(p_email text,p_password text)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare account_row public.international_healthcare_dpr_accounts%rowtype; credential_row public.international_healthcare_dpr_account_credentials%rowtype; raw_token text;
begin
  select * into account_row from public.international_healthcare_dpr_accounts where lower(trim(email))=lower(trim(p_email)) limit 1;
  if account_row.id is null or account_row.status not in ('invited','active') then raise exception 'Email or password is incorrect' using errcode='28000'; end if;
  select * into credential_row from public.international_healthcare_dpr_account_credentials where account_id=account_row.id;
  if credential_row.locked_until is not null and credential_row.locked_until>now() then raise exception 'Account temporarily locked. Try again later' using errcode='28000'; end if;
  if credential_row.password_hash is null or crypt(coalesce(p_password,''),credential_row.password_hash)<>credential_row.password_hash then
    update public.international_healthcare_dpr_account_credentials set failed_attempts=failed_attempts+1,locked_until=case when failed_attempts+1>=8 then now()+interval '15 minutes' else locked_until end,updated_at=now() where account_id=account_row.id;
    raise exception 'Email or password is incorrect' using errcode='28000';
  end if;
  update public.international_healthcare_dpr_account_credentials set failed_attempts=0,locked_until=null,updated_at=now() where account_id=account_row.id;
  raw_token:=encode(gen_random_bytes(32),'hex');
  insert into public.international_healthcare_dpr_account_sessions(account_id,token_hash,expires_at) values(account_row.id,encode(digest(convert_to(raw_token,'UTF8'),'sha256'),'hex'),now()+interval '30 days');
  return jsonb_build_object('session_token',raw_token,'must_change_password',credential_row.must_change_password,'email',account_row.email,'display_name',account_row.full_name);
end;
$$;

create or replace function public.international_healthcare_dpr_change_account_password(p_session_token text,p_new_password text)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare actor record;
begin
  select * into actor from public.international_healthcare_dpr_validate_account_session(p_session_token) limit 1;
  if actor.account_id is null then raise exception 'Invalid or expired DPR session' using errcode='28000'; end if;
  if length(coalesce(p_new_password,''))<8 then raise exception 'Password must contain at least 8 characters'; end if;
  update public.international_healthcare_dpr_account_credentials set password_hash=crypt(p_new_password,gen_salt('bf',12)),must_change_password=false,password_changed_at=clock_timestamp(),failed_attempts=0,locked_until=null,updated_at=now() where account_id=actor.account_id;
  return jsonb_build_object('ok',true);
end;
$$;

create or replace function public.international_healthcare_dpr_account_logout(p_session_token text)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
begin
  update public.international_healthcare_dpr_account_sessions set revoked_at=now() where token_hash=encode(digest(convert_to(coalesce(p_session_token,''),'UTF8'),'sha256'),'hex') and revoked_at is null;
  return jsonb_build_object('ok',true);
end;
$$;

create or replace function public.international_healthcare_dpr_local_api(p_session_token text,p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare ems_actor record; dpr_actor record; actor_app_id uuid; actor_account_id uuid; actor_email text; actor_name text; actor_phone text; actor_designation text; actor_must_change boolean:=false; doc record; level text; admin_access boolean:=false; can_print_value boolean:=false; can_download_value boolean:=false;
begin
  select * into dpr_actor from public.international_healthcare_dpr_validate_account_session(p_session_token) limit 1;
  if dpr_actor.account_id is not null then actor_account_id:=dpr_actor.account_id;actor_email:=dpr_actor.email;actor_name:=dpr_actor.display_name;actor_phone:=dpr_actor.phone;actor_designation:=dpr_actor.designation;actor_must_change:=dpr_actor.must_change_password;
  else select * into ems_actor from public.ems_local_validate_session(p_session_token) limit 1;actor_app_id:=ems_actor.app_user_id;actor_email:=ems_actor.email;actor_name:=ems_actor.display_name;actor_phone:=ems_actor.phone;actor_must_change:=coalesce((select c.must_change_password from public.international_healthcare_dpr_credentials c where c.user_id=actor_app_id),false); end if;
  if actor_account_id is null and actor_app_id is null then raise exception 'Invalid or expired DPR session' using errcode='28000'; end if;
  admin_access:=lower(trim(actor_email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') or exists(select 1 from public.international_healthcare_dpr_access a where a.user_id=actor_app_id and a.access_level='admin' and (a.expires_at is null or a.expires_at>now())) or exists(select 1 from public.international_healthcare_dpr_account_access a where a.account_id=actor_account_id and a.access_level='admin' and (a.expires_at is null or a.expires_at>now()));
  if admin_access then level:='admin';can_print_value:=true;can_download_value:=true;
  elsif actor_account_id is not null then select access_level,can_print,can_download into level,can_print_value,can_download_value from public.international_healthcare_dpr_account_access where account_id=actor_account_id and (expires_at is null or expires_at>now());
  else select access_level,can_print,can_download into level,can_print_value,can_download_value from public.international_healthcare_dpr_access where user_id=actor_app_id and (expires_at is null or expires_at>now()); end if;
  if p_action='context' then return jsonb_build_object('user_id',coalesce(actor_account_id,actor_app_id),'principal_type',case when actor_account_id is not null then 'dpr' else 'ems' end,'email',actor_email,'display_name',actor_name,'phone',actor_phone,'designation',actor_designation,'access_level',level,'is_admin',admin_access,'can_print',can_print_value,'can_download',can_download_value,'must_change_password',actor_must_change,'document_exists',exists(select 1 from public.international_healthcare_dpr_documents where slug='international-healthcare-strategy'),'document_locked',coalesce((select is_locked from public.international_healthcare_dpr_documents where slug='international-healthcare-strategy'),true)); end if;
  if level is null then raise exception 'DPR access has not been assigned' using errcode='42501'; end if;
  if p_action='document' then select * into doc from public.international_healthcare_dpr_documents where slug='international-healthcare-strategy';if doc.slug is null then return null;end if;if doc.is_locked and not admin_access then raise exception 'DPR is locked by an administrator' using errcode='42501';end if;return to_jsonb(doc)-'updated_by';
  elsif p_action='state' then if actor_account_id is not null then return coalesce((select jsonb_build_object('model',model,'tracker',tracker) from public.international_healthcare_dpr_account_state where document_slug='international-healthcare-strategy' and account_id=actor_account_id),jsonb_build_object('model','{}'::jsonb,'tracker','{}'::jsonb));else return coalesce((select jsonb_build_object('model',model,'tracker',tracker) from public.international_healthcare_dpr_user_state where document_slug='international-healthcare-strategy' and user_id=actor_app_id),jsonb_build_object('model','{}'::jsonb,'tracker','{}'::jsonb));end if;
  elsif p_action='save_state' then if level not in ('contributor','admin') then raise exception 'Contributor access is required' using errcode='42501';end if;if actor_account_id is not null then insert into public.international_healthcare_dpr_account_state(document_slug,account_id,model,tracker,updated_at) values('international-healthcare-strategy',actor_account_id,coalesce(p_payload->'model','{}'::jsonb),coalesce(p_payload->'tracker','{}'::jsonb),now()) on conflict(document_slug,account_id) do update set model=excluded.model,tracker=excluded.tracker,updated_at=now();else insert into public.international_healthcare_dpr_user_state(document_slug,user_id,model,tracker,updated_at) values('international-healthcare-strategy',actor_app_id,coalesce(p_payload->'model','{}'::jsonb),coalesce(p_payload->'tracker','{}'::jsonb),now()) on conflict(document_slug,user_id) do update set model=excluded.model,tracker=excluded.tracker,updated_at=now();end if;return jsonb_build_object('ok',true);end if;
  if not admin_access then raise exception 'DPR administrator access required' using errcode='42501';end if;
  if p_action='upload_document' then if length(coalesce(p_payload->>'html','')) not between 1000 and 2000000 then raise exception 'Invalid DPR document';end if;insert into public.international_healthcare_dpr_documents(slug,document_html,version,is_locked,updated_by,updated_at) values('international-healthcare-strategy',p_payload->>'html',1,true,actor_app_id,now()) on conflict(slug) do update set document_html=excluded.document_html,version=public.international_healthcare_dpr_documents.version+1,is_locked=true,updated_by=actor_app_id,updated_at=now();return jsonb_build_object('ok',true);
  elsif p_action='set_lock' then update public.international_healthcare_dpr_documents set is_locked=coalesce((p_payload->>'locked')::boolean,true),updated_by=actor_app_id,updated_at=now() where slug='international-healthcare-strategy';return jsonb_build_object('ok',true);end if;
  raise exception 'Unknown DPR action';
end;
$$;

create or replace function public.international_healthcare_dpr_signed_api(p_session_token text,p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare ems_actor record; dpr_actor record; actor_app_id uuid; actor_account_id uuid; actor_email text; is_admin boolean:=false; invite public.international_healthcare_dpr_invitations%rowtype; agreement public.international_healthcare_dpr_agreement_versions%rowtype; account_row public.international_healthcare_dpr_accounts%rowtype; raw_token text; token_hash text; temporary_password text; headers jsonb:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);ip_text text;observed_ip inet;image_bytes bytea;signature_bytes bytea;accepted_count integer;kind text;device_id_value text;
begin
  select * into dpr_actor from public.international_healthcare_dpr_validate_account_session(p_session_token) limit 1;
  if dpr_actor.account_id is not null then actor_account_id:=dpr_actor.account_id;actor_email:=dpr_actor.email;else select * into ems_actor from public.ems_local_validate_session(p_session_token) limit 1;actor_app_id:=ems_actor.app_user_id;actor_email:=ems_actor.email;end if;
  if actor_account_id is null and actor_app_id is null then raise exception 'Invalid or expired DPR session' using errcode='28000';end if;
  is_admin:=lower(trim(actor_email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') or exists(select 1 from public.international_healthcare_dpr_access where user_id=actor_app_id and access_level='admin' and (expires_at is null or expires_at>now())) or exists(select 1 from public.international_healthcare_dpr_account_access where account_id=actor_account_id and access_level='admin' and (expires_at is null or expires_at>now()));
  ip_text:=nullif(trim(split_part(coalesce(headers->>'cf-connecting-ip',headers->>'x-real-ip',headers->>'x-forwarded-for',''),',',1)),'');begin observed_ip:=ip_text::inet;exception when others then observed_ip:=null;end;
  if p_action in ('status','accept_agreement','record_identity') then select * into invite from public.international_healthcare_dpr_invitations i where ((actor_account_id is not null and i.dpr_account_id=actor_account_id) or (actor_app_id is not null and i.user_id=actor_app_id)) and i.status in ('pending','opened') order by i.invited_at desc limit 1;end if;
  if p_action='status' then if invite.id is null then return jsonb_build_object('onboarding_required',false);end if;if nullif(p_payload->>'invite_token','') is not null then token_hash:=encode(digest(convert_to(p_payload->>'invite_token','UTF8'),'sha256'),'hex');if token_hash is distinct from invite.invite_token_hash then raise exception 'This invitation link is invalid or has been replaced' using errcode='28000';end if;end if;if invite.status='pending' then update public.international_healthcare_dpr_invitations set status='opened',opened_at=clock_timestamp(),updated_at=now() where id=invite.id;end if;insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,actor_dpr_account_id,event_type,event_detail,ip_address,user_agent) values(invite.id,actor_app_id,actor_account_id,'invitation_opened',jsonb_build_object('email',actor_email),observed_ip,left(headers->>'user-agent',1000));return jsonb_build_object('onboarding_required',true,'invitation_id',invite.id,'full_name',invite.full_name,'email',invite.email,'mobile',invite.mobile,'designation',invite.designation,'accepted_kinds',coalesce((select jsonb_agg(agreement_kind) from public.international_healthcare_dpr_acceptances where invitation_id=invite.id),'[]'::jsonb),'agreements',coalesce((select jsonb_agg(jsonb_build_object('kind',agreement_kind,'version',version,'title',title,'body',body_text,'sha256',body_sha256) order by case agreement_kind when 'confidentiality' then 1 else 2 end) from public.international_healthcare_dpr_agreement_versions where is_active),'[]'::jsonb));end if;
  if p_action='accept_agreement' then if invite.id is null then raise exception 'No pending DPR invitation was found';end if;kind:=p_payload->>'agreement_kind';select * into agreement from public.international_healthcare_dpr_agreement_versions where agreement_kind=kind and is_active limit 1;if agreement.id is null then raise exception 'The current agreement could not be loaded';end if;if lower(trim(coalesce(p_payload->>'typed_full_name',''))) is distinct from lower(trim(invite.full_name)) then raise exception 'Type the invited full name exactly as shown';end if;if coalesce((p_payload->>'confirmed')::boolean,false) is not true then raise exception 'Agreement confirmation is required';end if;if coalesce(nullif(p_payload->>'signature_method',''),'typed_name')<>'typed_name' then raise exception 'Typed-name electronic signature is required';end if;signature_bytes:=convert_to(trim(p_payload->>'typed_full_name'),'UTF8');insert into public.international_healthcare_dpr_acceptances(invitation_id,agreement_version_id,agreement_kind,agreement_version,agreement_sha256,typed_full_name,signature_mime_type,signature_method,signature_data,signature_sha256,accepted_ip,user_agent) values(invite.id,agreement.id,kind,agreement.version,agreement.body_sha256,trim(p_payload->>'typed_full_name'),'text/plain;charset=utf-8','typed_name',signature_bytes,encode(digest(signature_bytes,'sha256'),'hex'),observed_ip,left(headers->>'user-agent',1000));insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,actor_dpr_account_id,event_type,event_detail,ip_address,user_agent) values(invite.id,actor_app_id,actor_account_id,'agreement_signed',jsonb_build_object('agreement_kind',kind,'version',agreement.version,'sha256',agreement.body_sha256,'signature_method','typed_name'),observed_ip,left(headers->>'user-agent',1000));return jsonb_build_object('ok',true,'signed_at',clock_timestamp());end if;
  if p_action='record_identity' then if invite.id is null then raise exception 'No pending DPR invitation was found';end if;select count(*) into accepted_count from public.international_healthcare_dpr_acceptances where invitation_id=invite.id;if accepted_count<>2 then raise exception 'Sign both agreements separately before identity confirmation';end if;if coalesce((p_payload->>'photo_consent')::boolean,false) is not true or coalesce((p_payload->>'location_consent')::boolean,false) is not true then raise exception 'Photo and location consent are required for this protected access';end if;if coalesce((p_payload->>'face_detected')::boolean,false) is not true or coalesce((p_payload->>'face_confidence')::numeric,0)<0.90 then raise exception 'A clear live face detection result above 90%% is required';end if;begin image_bytes:=decode(regexp_replace(coalesce(p_payload->>'photo_base64',''),'^data:image/jpeg;base64,',''),'base64');exception when others then raise exception 'Live face image is invalid';end;if octet_length(image_bytes) not between 1000 and 1500000 then raise exception 'Live face image must be between 1 KB and 1.5 MB';end if;if (p_payload->>'latitude')::numeric not between -90 and 90 or (p_payload->>'longitude')::numeric not between -180 and 180 then raise exception 'Captured location is invalid';end if;device_id_value:=left(nullif(trim(coalesce(p_payload->>'device_id','')),''),120);insert into public.international_healthcare_dpr_identity_evidence(invitation_id,photo_data,photo_sha256,face_detected,face_confidence,face_detector,photo_consent_at,location_consent_at,latitude,longitude,location_accuracy_m,location_captured_at,accepted_ip,user_agent,device_id) values(invite.id,image_bytes,encode(digest(image_bytes,'sha256'),'hex'),true,(p_payload->>'face_confidence')::numeric,'MediaPipe FaceDetector blaze_face_short_range 0.10.35',clock_timestamp(),clock_timestamp(),(p_payload->>'latitude')::numeric,(p_payload->>'longitude')::numeric,coalesce((p_payload->>'location_accuracy_m')::numeric,0),coalesce((p_payload->>'location_captured_at')::timestamptz,clock_timestamp()),observed_ip,left(headers->>'user-agent',1000),device_id_value);if invite.dpr_account_id is not null then insert into public.international_healthcare_dpr_account_access(account_id,access_level,can_print,can_download,expires_at,granted_by,updated_at) values(invite.dpr_account_id,invite.access_level,invite.can_print,invite.can_download,invite.access_expires_at,invite.invited_by,now()) on conflict(account_id) do update set access_level=excluded.access_level,can_print=excluded.can_print,can_download=excluded.can_download,expires_at=excluded.expires_at,granted_by=excluded.granted_by,updated_at=now();update public.international_healthcare_dpr_accounts set status='active',updated_at=now() where id=invite.dpr_account_id;else insert into public.international_healthcare_dpr_access(user_id,access_level,can_print,can_download,expires_at,granted_by,updated_at) values(invite.user_id,invite.access_level,invite.can_print,invite.can_download,invite.access_expires_at,invite.invited_by,now()) on conflict(user_id) do update set access_level=excluded.access_level,can_print=excluded.can_print,can_download=excluded.can_download,expires_at=excluded.expires_at,granted_by=excluded.granted_by,updated_at=now();end if;update public.international_healthcare_dpr_invitations set status='active',activated_at=clock_timestamp(),updated_at=now() where id=invite.id;insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,actor_dpr_account_id,event_type,event_detail,ip_address,user_agent) values(invite.id,actor_app_id,actor_account_id,'access_activated',jsonb_build_object('access_level',invite.access_level,'face_confidence',(p_payload->>'face_confidence')::numeric,'location_accuracy_m',coalesce((p_payload->>'location_accuracy_m')::numeric,0)),observed_ip,left(headers->>'user-agent',1000));return jsonb_build_object('ok',true,'activated_at',clock_timestamp());end if;
  if p_action='log_event' then if coalesce(p_payload->>'event_type','') not in ('session_entry','document_open','document_close','state_save','print_requested','download_requested') then raise exception 'Unsupported audit event';end if;select * into invite from public.international_healthcare_dpr_invitations i where ((actor_account_id is not null and i.dpr_account_id=actor_account_id) or (actor_app_id is not null and i.user_id=actor_app_id)) and i.status='active' order by i.activated_at desc limit 1;insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,actor_dpr_account_id,event_type,event_detail,ip_address,user_agent) values(invite.id,actor_app_id,actor_account_id,p_payload->>'event_type',coalesce(p_payload->'detail','{}'::jsonb),observed_ip,left(headers->>'user-agent',1000));return jsonb_build_object('ok',true);end if;
  if not is_admin then raise exception 'DPR administrator access required' using errcode='42501';end if;
  if p_action='create_invite' then if lower(trim(coalesce(p_payload->>'email',''))) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then raise exception 'Protected administrators do not require a standalone invitation';end if;if length(trim(coalesce(p_payload->>'full_name','')))<2 then raise exception 'Full name is required';end if;if length(regexp_replace(coalesce(p_payload->>'mobile',''),'\D','','g')) not between 8 and 15 then raise exception 'Enter a valid mobile number';end if;if length(trim(coalesce(p_payload->>'designation','')))<2 then raise exception 'Designation is required';end if;if coalesce(p_payload->>'access_level','') not in ('viewer','contributor','admin') then raise exception 'Invalid DPR access level';end if;select * into account_row from public.international_healthcare_dpr_accounts where lower(trim(email))=lower(trim(p_payload->>'email')) limit 1;if account_row.id is null then insert into public.international_healthcare_dpr_accounts(email,mobile,full_name,designation,status) values(lower(trim(p_payload->>'email')),trim(p_payload->>'mobile'),trim(p_payload->>'full_name'),trim(p_payload->>'designation'),'invited') returning * into account_row;else update public.international_healthcare_dpr_accounts set mobile=trim(p_payload->>'mobile'),full_name=trim(p_payload->>'full_name'),designation=trim(p_payload->>'designation'),status='invited',updated_at=now() where id=account_row.id returning * into account_row;end if;temporary_password:=encode(gen_random_bytes(6),'hex');insert into public.international_healthcare_dpr_account_credentials(account_id,password_hash,must_change_password,updated_at) values(account_row.id,crypt(temporary_password,gen_salt('bf',12)),true,now()) on conflict(account_id) do update set password_hash=excluded.password_hash,must_change_password=true,password_changed_at=null,failed_attempts=0,locked_until=null,updated_at=now();update public.international_healthcare_dpr_invitations set status='superseded',updated_at=now() where dpr_account_id=account_row.id and status in ('pending','opened');delete from public.international_healthcare_dpr_account_access where account_id=account_row.id;raw_token:=encode(gen_random_bytes(24),'hex');token_hash:=encode(digest(convert_to(raw_token,'UTF8'),'sha256'),'hex');insert into public.international_healthcare_dpr_invitations(dpr_account_id,full_name,mobile,email,designation,access_level,can_print,can_download,access_expires_at,invite_token_hash,invited_by) values(account_row.id,trim(p_payload->>'full_name'),trim(p_payload->>'mobile'),lower(trim(p_payload->>'email')),trim(p_payload->>'designation'),p_payload->>'access_level',coalesce((p_payload->>'can_print')::boolean,false),coalesce((p_payload->>'can_download')::boolean,false),nullif(p_payload->>'expires_at','')::timestamptz,token_hash,actor_app_id) returning * into invite;insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent) values(invite.id,actor_app_id,'invitation_created',jsonb_build_object('email',invite.email,'designation',invite.designation,'access_level',invite.access_level,'account_type','standalone_dpr'),observed_ip,left(headers->>'user-agent',1000));return jsonb_build_object('ok',true,'invitation_id',invite.id,'invite_token',raw_token,'temporary_password',temporary_password,'email',invite.email,'status',invite.status);
  elsif p_action='list_access' then return coalesce((select jsonb_agg(row_data order by lower(row_data->>'email')) from (select jsonb_build_object('invitation_id',i.id,'email',i.email,'full_name',i.full_name,'mobile',i.mobile,'designation',i.designation,'access_level',i.access_level,'can_print',i.can_print,'can_download',i.can_download,'expires_at',i.access_expires_at,'status',i.status,'invited_at',i.invited_at,'opened_at',i.opened_at,'activated_at',i.activated_at,'account_type',case when i.dpr_account_id is not null then 'DPR only' else 'EMS' end,'confidentiality_signed_at',(select signed_at from public.international_healthcare_dpr_acceptances where invitation_id=i.id and agreement_kind='confidentiality'),'restricted_use_signed_at',(select signed_at from public.international_healthcare_dpr_acceptances where invitation_id=i.id and agreement_kind='restricted_use'),'identity_captured_at',(select captured_at from public.international_healthcare_dpr_identity_evidence where invitation_id=i.id),'protected_admin',false) row_data from public.international_healthcare_dpr_invitations i where i.status<>'superseded' union all select jsonb_build_object('email',au.email,'full_name',au.display_name,'mobile',au.phone,'designation','Protected DPR administrator','access_level','admin','can_print',true,'can_download',true,'status','active','account_type','EMS administrator','protected_admin',true) from public.app_users au where lower(trim(au.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') and au.deleted_at is null and not exists(select 1 from public.international_healthcare_dpr_invitations pi where pi.user_id=au.id and pi.status<>'superseded'))q),'[]'::jsonb);
  elsif p_action='get_evidence' then select * into invite from public.international_healthcare_dpr_invitations where id=(p_payload->>'invitation_id')::uuid;if invite.id is null then raise exception 'Invitation not found';end if;return jsonb_build_object('invitation',to_jsonb(invite)-'invite_token_hash','photo',coalesce((select 'data:image/jpeg;base64,'||encode(photo_data,'base64') from public.international_healthcare_dpr_identity_evidence where invitation_id=invite.id),null),'identity',coalesce((select to_jsonb(e)-'photo_data' from public.international_healthcare_dpr_identity_evidence e where invitation_id=invite.id),'{}'::jsonb),'acceptances',coalesce((select jsonb_agg(to_jsonb(a)-'signature_data' order by signed_at) from public.international_healthcare_dpr_acceptances a where invitation_id=invite.id),'[]'::jsonb),'events',coalesce((select jsonb_agg(to_jsonb(ev) order by occurred_at desc) from (select * from public.international_healthcare_dpr_audit_events where invitation_id=invite.id order by occurred_at desc limit 200)ev),'[]'::jsonb));
  elsif p_action='revoke_invite' then select * into invite from public.international_healthcare_dpr_invitations where id=(p_payload->>'invitation_id')::uuid;if invite.id is null then raise exception 'Invitation not found';end if;update public.international_healthcare_dpr_invitations set status='revoked',revoked_at=clock_timestamp(),updated_at=now() where id=invite.id;if invite.dpr_account_id is not null then delete from public.international_healthcare_dpr_account_access where account_id=invite.dpr_account_id;update public.international_healthcare_dpr_accounts set status='revoked',updated_at=now() where id=invite.dpr_account_id;update public.international_healthcare_dpr_account_sessions set revoked_at=now() where account_id=invite.dpr_account_id and revoked_at is null;else delete from public.international_healthcare_dpr_access where user_id=invite.user_id;end if;insert into public.international_healthcare_dpr_audit_events(invitation_id,actor_user_id,event_type,event_detail,ip_address,user_agent) values(invite.id,actor_app_id,'access_revoked','{}'::jsonb,observed_ip,left(headers->>'user-agent',1000));return jsonb_build_object('ok',true);end if;
  raise exception 'Unknown signed DPR action';
end;
$$;

revoke all on function public.international_healthcare_dpr_validate_account_session(text) from public;
revoke all on function public.international_healthcare_dpr_account_login(text,text) from public;
revoke all on function public.international_healthcare_dpr_change_account_password(text,text) from public;
revoke all on function public.international_healthcare_dpr_account_logout(text) from public;
grant execute on function public.international_healthcare_dpr_account_login(text,text),public.international_healthcare_dpr_change_account_password(text,text),public.international_healthcare_dpr_account_logout(text) to anon,authenticated,service_role;
grant execute on function public.international_healthcare_dpr_validate_account_session(text) to service_role;
revoke all on function public.international_healthcare_dpr_local_api(text,text,jsonb),public.international_healthcare_dpr_signed_api(text,text,jsonb) from public;
grant execute on function public.international_healthcare_dpr_local_api(text,text,jsonb),public.international_healthcare_dpr_signed_api(text,text,jsonb) to anon,authenticated,service_role;

comment on table public.international_healthcare_dpr_accounts is 'Standalone DPR identities. These are not EMS users and receive no EMS access.';
notify pgrst,'reload schema';
commit;


