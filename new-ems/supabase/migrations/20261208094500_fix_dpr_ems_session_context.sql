begin;

create or replace function public.international_healthcare_dpr_local_api(
  p_session_token text,
  p_action text,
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
  actor_name text;
  actor_phone text;
  actor_designation text;
  actor_must_change boolean:=false;
  doc record;
  level text;
  admin_access boolean:=false;
  can_print_value boolean:=false;
  can_download_value boolean:=false;
begin
  select * into dpr_actor from public.international_healthcare_dpr_validate_account_session(p_session_token) limit 1;
  if dpr_actor.account_id is not null then
    actor_account_id:=dpr_actor.account_id;
    actor_email:=dpr_actor.email;
    actor_name:=dpr_actor.display_name;
    actor_phone:=dpr_actor.phone;
    actor_designation:=dpr_actor.designation;
    actor_must_change:=dpr_actor.must_change_password;
  else
    select * into ems_actor from public.ems_local_validate_session(p_session_token) limit 1;
    actor_app_id:=ems_actor.app_user_id;
    actor_email:=ems_actor.email;
    actor_name:=ems_actor.display_name;
    select au.phone into actor_phone from public.app_users au where au.id=actor_app_id;
    actor_must_change:=coalesce((select c.must_change_password from public.international_healthcare_dpr_credentials c where c.user_id=actor_app_id),false);
  end if;
  if actor_account_id is null and actor_app_id is null then raise exception 'Invalid or expired DPR session' using errcode='28000'; end if;
  admin_access:=lower(trim(actor_email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com')
    or exists(select 1 from public.international_healthcare_dpr_access a where a.user_id=actor_app_id and a.access_level='admin' and (a.expires_at is null or a.expires_at>now()))
    or exists(select 1 from public.international_healthcare_dpr_account_access a where a.account_id=actor_account_id and a.access_level='admin' and (a.expires_at is null or a.expires_at>now()));
  if admin_access then
    level:='admin';can_print_value:=true;can_download_value:=true;
  elsif actor_account_id is not null then
    select access_level,can_print,can_download into level,can_print_value,can_download_value
    from public.international_healthcare_dpr_account_access where account_id=actor_account_id and (expires_at is null or expires_at>now());
  else
    select access_level,can_print,can_download into level,can_print_value,can_download_value
    from public.international_healthcare_dpr_access where user_id=actor_app_id and (expires_at is null or expires_at>now());
  end if;
  if p_action='context' then
    return jsonb_build_object(
      'user_id',coalesce(actor_account_id,actor_app_id),
      'principal_type',case when actor_account_id is not null then 'dpr' else 'ems' end,
      'email',actor_email,'display_name',actor_name,'phone',actor_phone,'designation',actor_designation,
      'access_level',level,'is_admin',admin_access,'can_print',can_print_value,'can_download',can_download_value,
      'must_change_password',actor_must_change,
      'document_exists',exists(select 1 from public.international_healthcare_dpr_documents where slug='international-healthcare-strategy'),
      'document_locked',coalesce((select is_locked from public.international_healthcare_dpr_documents where slug='international-healthcare-strategy'),true)
    );
  end if;
  if level is null then raise exception 'DPR access has not been assigned' using errcode='42501'; end if;
  if p_action='document' then
    select * into doc from public.international_healthcare_dpr_documents where slug='international-healthcare-strategy';
    if doc.slug is null then return null;end if;
    if doc.is_locked and not admin_access then raise exception 'DPR is locked by an administrator' using errcode='42501';end if;
    return to_jsonb(doc)-'updated_by';
  elsif p_action='state' then
    if actor_account_id is not null then
      return coalesce((select jsonb_build_object('model',model,'tracker',tracker) from public.international_healthcare_dpr_account_state where document_slug='international-healthcare-strategy' and account_id=actor_account_id),jsonb_build_object('model','{}'::jsonb,'tracker','{}'::jsonb));
    else
      return coalesce((select jsonb_build_object('model',model,'tracker',tracker) from public.international_healthcare_dpr_user_state where document_slug='international-healthcare-strategy' and user_id=actor_app_id),jsonb_build_object('model','{}'::jsonb,'tracker','{}'::jsonb));
    end if;
  elsif p_action='save_state' then
    if level not in ('contributor','admin') then raise exception 'Contributor access is required' using errcode='42501';end if;
    if actor_account_id is not null then
      insert into public.international_healthcare_dpr_account_state(document_slug,account_id,model,tracker,updated_at)
      values('international-healthcare-strategy',actor_account_id,coalesce(p_payload->'model','{}'::jsonb),coalesce(p_payload->'tracker','{}'::jsonb),now())
      on conflict(document_slug,account_id) do update set model=excluded.model,tracker=excluded.tracker,updated_at=now();
    else
      insert into public.international_healthcare_dpr_user_state(document_slug,user_id,model,tracker,updated_at)
      values('international-healthcare-strategy',actor_app_id,coalesce(p_payload->'model','{}'::jsonb),coalesce(p_payload->'tracker','{}'::jsonb),now())
      on conflict(document_slug,user_id) do update set model=excluded.model,tracker=excluded.tracker,updated_at=now();
    end if;
    return jsonb_build_object('ok',true);
  end if;
  if not admin_access then raise exception 'DPR administrator access required' using errcode='42501';end if;
  if p_action='upload_document' then
    if length(coalesce(p_payload->>'html','')) not between 1000 and 2000000 then raise exception 'Invalid DPR document';end if;
    insert into public.international_healthcare_dpr_documents(slug,document_html,version,is_locked,updated_by,updated_at)
    values('international-healthcare-strategy',p_payload->>'html',1,true,actor_app_id,now())
    on conflict(slug) do update set document_html=excluded.document_html,version=public.international_healthcare_dpr_documents.version+1,is_locked=true,updated_by=actor_app_id,updated_at=now();
    return jsonb_build_object('ok',true);
  elsif p_action='set_lock' then
    update public.international_healthcare_dpr_documents
    set is_locked=coalesce((p_payload->>'locked')::boolean,true),updated_by=actor_app_id,updated_at=now()
    where slug='international-healthcare-strategy';
    return jsonb_build_object('ok',true);
  end if;
  raise exception 'Unknown DPR action';
end;
$$;

revoke all on function public.international_healthcare_dpr_local_api(text,text,jsonb) from public;
grant execute on function public.international_healthcare_dpr_local_api(text,text,jsonb) to anon,authenticated,service_role;

commit;


