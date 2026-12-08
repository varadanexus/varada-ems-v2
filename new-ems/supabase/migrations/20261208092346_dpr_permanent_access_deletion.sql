begin;

create or replace function public.international_healthcare_dpr_delete_account(
  p_session_token text,
  p_invitation_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path='public','extensions'
as $$
declare
  ems_actor record;
  dpr_actor record;
  actor_app_id uuid;
  actor_account_id uuid;
  actor_email text;
  is_admin boolean:=false;
  invite public.international_healthcare_dpr_invitations%rowtype;
  headers jsonb:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
  ip_text text;
  observed_ip inet;
begin
  select * into dpr_actor
  from public.international_healthcare_dpr_validate_account_session(p_session_token)
  limit 1;

  if dpr_actor.account_id is not null then
    actor_account_id:=dpr_actor.account_id;
    actor_email:=dpr_actor.email;
  else
    select * into ems_actor
    from public.ems_local_validate_session(p_session_token)
    limit 1;
    actor_app_id:=ems_actor.app_user_id;
    actor_email:=ems_actor.email;
  end if;

  if actor_account_id is null and actor_app_id is null then
    raise exception 'Invalid or expired DPR session' using errcode='28000';
  end if;

  is_admin:=lower(trim(actor_email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com')
    or exists(
      select 1 from public.international_healthcare_dpr_access
      where user_id=actor_app_id and access_level='admin' and (expires_at is null or expires_at>now())
    )
    or exists(
      select 1 from public.international_healthcare_dpr_account_access
      where account_id=actor_account_id and access_level='admin' and (expires_at is null or expires_at>now())
    );

  if not is_admin then
    raise exception 'DPR administrator access required' using errcode='42501';
  end if;

  select * into invite
  from public.international_healthcare_dpr_invitations
  where id=p_invitation_id
  for update;

  if invite.id is null then
    raise exception 'DPR access record not found';
  end if;
  if lower(trim(invite.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then
    raise exception 'Protected administrator access cannot be deleted';
  end if;

  ip_text:=nullif(trim(split_part(coalesce(
    headers->>'cf-connecting-ip',
    headers->>'x-real-ip',
    headers->>'x-forwarded-for',
    ''
  ),',',1)),'');
  begin observed_ip:=ip_text::inet;exception when others then observed_ip:=null;end;

  insert into public.international_healthcare_dpr_audit_events(
    invitation_id,actor_user_id,actor_dpr_account_id,event_type,event_detail,ip_address,user_agent
  ) values(
    invite.id,actor_app_id,actor_account_id,'access_deleted',
    jsonb_build_object(
      'deleted_invitation_id',invite.id,
      'deleted_account_id',invite.dpr_account_id,
      'email_sha256',encode(digest(convert_to(lower(trim(invite.email)),'UTF8'),'sha256'),'hex'),
      'access_level',invite.access_level,
      'previous_status',invite.status,
      'account_type',case when invite.dpr_account_id is not null then 'standalone_dpr' else 'ems' end
    ),
    observed_ip,left(headers->>'user-agent',1000)
  );

  if invite.dpr_account_id is not null then
    update public.international_healthcare_dpr_account_sessions
    set revoked_at=coalesce(revoked_at,now())
    where account_id=invite.dpr_account_id;
    delete from public.international_healthcare_dpr_accounts
    where id=invite.dpr_account_id;
  else
    delete from public.international_healthcare_dpr_access
    where user_id=invite.user_id;
    delete from public.international_healthcare_dpr_invitations
    where id=invite.id;
  end if;

  return jsonb_build_object('ok',true,'deleted',true,'invitation_id',invite.id);
end;
$$;

revoke all on function public.international_healthcare_dpr_delete_account(text,uuid) from public;
grant execute on function public.international_healthcare_dpr_delete_account(text,uuid) to anon,authenticated,service_role;

comment on function public.international_healthcare_dpr_delete_account(text,uuid)
is 'Permanently removes a non-protected DPR access account after revoking its sessions; only a validated DPR administrator may call it.';

create or replace function public.international_healthcare_dpr_update_account(
  p_session_token text,
  p_invitation_id uuid,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path='public','extensions'
as $$
declare
  ems_actor record;
  dpr_actor record;
  actor_app_id uuid;
  actor_account_id uuid;
  actor_email text;
  is_admin boolean:=false;
  invite public.international_healthcare_dpr_invitations%rowtype;
  new_name text:=trim(coalesce(p_payload->>'full_name',''));
  new_mobile text:=trim(coalesce(p_payload->>'mobile',''));
  new_email text:=lower(trim(coalesce(p_payload->>'email','')));
  new_designation text:=trim(coalesce(p_payload->>'designation',''));
  new_level text:=coalesce(p_payload->>'access_level','');
  new_print boolean:=coalesce((p_payload->>'can_print')::boolean,false);
  new_download boolean:=coalesce((p_payload->>'can_download')::boolean,false);
  new_expiry timestamptz:=nullif(p_payload->>'expires_at','')::timestamptz;
  changed_fields text[]:=array[]::text[];
begin
  select * into dpr_actor from public.international_healthcare_dpr_validate_account_session(p_session_token) limit 1;
  if dpr_actor.account_id is not null then
    actor_account_id:=dpr_actor.account_id;
    actor_email:=dpr_actor.email;
  else
    select * into ems_actor from public.ems_local_validate_session(p_session_token) limit 1;
    actor_app_id:=ems_actor.app_user_id;
    actor_email:=ems_actor.email;
  end if;
  if actor_account_id is null and actor_app_id is null then raise exception 'Invalid or expired DPR session' using errcode='28000';end if;
  is_admin:=lower(trim(actor_email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com')
    or exists(select 1 from public.international_healthcare_dpr_access where user_id=actor_app_id and access_level='admin' and (expires_at is null or expires_at>now()))
    or exists(select 1 from public.international_healthcare_dpr_account_access where account_id=actor_account_id and access_level='admin' and (expires_at is null or expires_at>now()));
  if not is_admin then raise exception 'DPR administrator access required' using errcode='42501';end if;

  select * into invite from public.international_healthcare_dpr_invitations where id=p_invitation_id for update;
  if invite.id is null then raise exception 'DPR access record not found';end if;
  if lower(trim(invite.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then raise exception 'Protected administrator access cannot be edited';end if;
  if length(new_name)<2 then raise exception 'Full name is required';end if;
  if new_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'Enter a valid email address';end if;
  if length(regexp_replace(new_mobile,'\D','','g')) not between 8 and 15 then raise exception 'Enter a valid mobile number';end if;
  if length(new_designation)<2 then raise exception 'Designation is required';end if;
  if new_level not in ('viewer','contributor','admin') then raise exception 'Invalid DPR access level';end if;

  if new_name is distinct from invite.full_name then changed_fields:=array_append(changed_fields,'full_name');end if;
  if new_mobile is distinct from invite.mobile then changed_fields:=array_append(changed_fields,'mobile');end if;
  if new_email is distinct from lower(trim(invite.email)) then changed_fields:=array_append(changed_fields,'email');end if;
  if new_designation is distinct from invite.designation then changed_fields:=array_append(changed_fields,'designation');end if;
  if new_level is distinct from invite.access_level then changed_fields:=array_append(changed_fields,'access_level');end if;
  if new_print is distinct from invite.can_print then changed_fields:=array_append(changed_fields,'can_print');end if;
  if new_download is distinct from invite.can_download then changed_fields:=array_append(changed_fields,'can_download');end if;
  if new_expiry is distinct from invite.access_expires_at then changed_fields:=array_append(changed_fields,'expires_at');end if;

  if invite.dpr_account_id is not null then
    update public.international_healthcare_dpr_accounts
    set full_name=new_name,mobile=new_mobile,email=new_email,designation=new_designation,updated_at=now()
    where id=invite.dpr_account_id;
    update public.international_healthcare_dpr_account_access
    set access_level=new_level,can_print=new_print,can_download=new_download,expires_at=new_expiry,updated_at=now()
    where account_id=invite.dpr_account_id;
  else
    update public.international_healthcare_dpr_access
    set access_level=new_level,can_print=new_print,can_download=new_download,expires_at=new_expiry,updated_at=now()
    where user_id=invite.user_id;
  end if;

  update public.international_healthcare_dpr_invitations
  set full_name=new_name,mobile=new_mobile,email=new_email,designation=new_designation,
      access_level=new_level,can_print=new_print,can_download=new_download,
      access_expires_at=new_expiry,updated_at=now()
  where id=invite.id;

  insert into public.international_healthcare_dpr_audit_events(
    invitation_id,actor_user_id,actor_dpr_account_id,event_type,event_detail
  ) values(
    invite.id,actor_app_id,actor_account_id,'access_details_updated',
    jsonb_build_object('changed_fields',to_jsonb(changed_fields),'email_sha256',encode(digest(convert_to(new_email,'UTF8'),'sha256'),'hex'))
  );

  return jsonb_build_object('ok',true,'updated',true,'invitation_id',invite.id,'changed_fields',to_jsonb(changed_fields));
end;
$$;

revoke all on function public.international_healthcare_dpr_update_account(text,uuid,jsonb) from public;
grant execute on function public.international_healthcare_dpr_update_account(text,uuid,jsonb) to anon,authenticated,service_role;

comment on function public.international_healthcare_dpr_update_account(text,uuid,jsonb)
is 'Updates a non-protected DPR access identity and permissions; only a validated DPR administrator may call it.';

create or replace function public.international_healthcare_dpr_restore_account(
  p_session_token text,
  p_invitation_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path='public','extensions'
as $$
declare
  ems_actor record;
  dpr_actor record;
  actor_app_id uuid;
  actor_account_id uuid;
  actor_email text;
  is_admin boolean:=false;
  old_invite public.international_healthcare_dpr_invitations%rowtype;
  new_invite public.international_healthcare_dpr_invitations%rowtype;
  raw_token text;
  token_hash text;
  temporary_password text;
begin
  select * into dpr_actor from public.international_healthcare_dpr_validate_account_session(p_session_token) limit 1;
  if dpr_actor.account_id is not null then
    actor_account_id:=dpr_actor.account_id;
    actor_email:=dpr_actor.email;
  else
    select * into ems_actor from public.ems_local_validate_session(p_session_token) limit 1;
    actor_app_id:=ems_actor.app_user_id;
    actor_email:=ems_actor.email;
  end if;
  if actor_account_id is null and actor_app_id is null then raise exception 'Invalid or expired DPR session' using errcode='28000';end if;
  is_admin:=lower(trim(actor_email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com')
    or exists(select 1 from public.international_healthcare_dpr_access where user_id=actor_app_id and access_level='admin' and (expires_at is null or expires_at>now()))
    or exists(select 1 from public.international_healthcare_dpr_account_access where account_id=actor_account_id and access_level='admin' and (expires_at is null or expires_at>now()));
  if not is_admin then raise exception 'DPR administrator access required' using errcode='42501';end if;

  select * into old_invite from public.international_healthcare_dpr_invitations where id=p_invitation_id for update;
  if old_invite.id is null or old_invite.status<>'revoked' then raise exception 'Only a revoked DPR account can be restored';end if;
  if old_invite.dpr_account_id is null then raise exception 'Legacy EMS access must be invited again from the access form';end if;
  if lower(trim(old_invite.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then raise exception 'Protected administrator access cannot be restored here';end if;

  temporary_password:=encode(gen_random_bytes(6),'hex');
  raw_token:=encode(gen_random_bytes(24),'hex');
  token_hash:=encode(digest(convert_to(raw_token,'UTF8'),'sha256'),'hex');

  update public.international_healthcare_dpr_account_sessions
  set revoked_at=coalesce(revoked_at,now())
  where account_id=old_invite.dpr_account_id;
  delete from public.international_healthcare_dpr_account_access where account_id=old_invite.dpr_account_id;
  update public.international_healthcare_dpr_accounts
  set status='invited',updated_at=now()
  where id=old_invite.dpr_account_id;
  insert into public.international_healthcare_dpr_account_credentials(
    account_id,password_hash,must_change_password,password_changed_at,failed_attempts,locked_until,updated_at
  ) values(
    old_invite.dpr_account_id,crypt(temporary_password,gen_salt('bf',12)),true,null,0,null,now()
  ) on conflict(account_id) do update set
    password_hash=excluded.password_hash,must_change_password=true,password_changed_at=null,
    failed_attempts=0,locked_until=null,updated_at=now();

  update public.international_healthcare_dpr_invitations
  set status='superseded',updated_at=now()
  where dpr_account_id=old_invite.dpr_account_id and status<>'superseded';

  insert into public.international_healthcare_dpr_invitations(
    dpr_account_id,full_name,mobile,email,designation,access_level,can_print,can_download,
    access_expires_at,invite_token_hash,invited_by
  ) values(
    old_invite.dpr_account_id,old_invite.full_name,old_invite.mobile,old_invite.email,
    old_invite.designation,old_invite.access_level,old_invite.can_print,old_invite.can_download,
    old_invite.access_expires_at,token_hash,actor_app_id
  ) returning * into new_invite;

  insert into public.international_healthcare_dpr_audit_events(
    invitation_id,actor_user_id,actor_dpr_account_id,event_type,event_detail
  ) values(
    new_invite.id,actor_app_id,actor_account_id,'access_restored',
    jsonb_build_object('previous_invitation_id',old_invite.id,'access_level',new_invite.access_level)
  );

  return jsonb_build_object(
    'ok',true,'invitation_id',new_invite.id,'invite_token',raw_token,
    'temporary_password',temporary_password,'email',new_invite.email,'status',new_invite.status
  );
end;
$$;

revoke all on function public.international_healthcare_dpr_restore_account(text,uuid) from public;
grant execute on function public.international_healthcare_dpr_restore_account(text,uuid) to anon,authenticated,service_role;

comment on function public.international_healthcare_dpr_restore_account(text,uuid)
is 'Reissues a revoked standalone DPR account with a fresh invitation and temporary password after administrator validation.';

commit;


