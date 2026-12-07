-- Protected International Healthcare DPR
-- Public Git hosts only the locked shell. The readable DPR HTML is uploaded
-- after an administrator signs in and is stored in this RLS-protected table.

begin;

create table if not exists public.international_healthcare_dpr_documents (
  slug text primary key,
  document_html text not null,
  version integer not null default 1 check (version > 0),
  is_locked boolean not null default true,
  updated_by uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint international_healthcare_dpr_documents_slug_chk
    check (slug ~ '^[a-z0-9][a-z0-9-]{2,80}$'),
  constraint international_healthcare_dpr_documents_html_chk
    check (length(document_html) between 1000 and 2000000)
);

create table if not exists public.international_healthcare_dpr_access (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  access_level text not null default 'viewer'
    check (access_level in ('viewer', 'contributor', 'admin')),
  can_print boolean not null default false,
  can_download boolean not null default false,
  expires_at timestamptz,
  granted_by uuid references public.app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.international_healthcare_dpr_credentials (
  user_id uuid primary key references public.app_users(id) on delete cascade,
  password_salt text not null check (password_salt ~ '^[0-9a-f]{32}$'),
  password_hash text not null check (password_hash ~ '^[0-9a-f]{64}$'),
  password_iterations integer not null default 310000 check (password_iterations between 100000 and 1000000),
  must_change_password boolean not null default true,
  password_changed_at timestamptz,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

update public.app_users
set phone = '8125625629', updated_at = now()
where lower(trim(email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com');

insert into public.international_healthcare_dpr_credentials
  (user_id, password_salt, password_hash, password_iterations, must_change_password)
select au.id,
       case lower(trim(au.email))
         when 'prudhvi@varadanexus.com' then '7ba31dcd92d80fd5a62fae5872dd978f'
         else 'e97ff9468249c3240860ac1a8893f6b5'
       end,
       case lower(trim(au.email))
         when 'prudhvi@varadanexus.com' then '8654e0d481783da354debdb9c50097f2087eed9b61f6f892c7d3ff5b2168361a'
         else '033cf766c099d3e435a00bf0dd5b0e65e7c470115808d8783a396b1febd8799a'
       end,
       310000,
       true
from public.app_users au
where lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com')
on conflict (user_id) do nothing;

create table if not exists public.international_healthcare_dpr_user_state (
  document_slug text not null references public.international_healthcare_dpr_documents(slug) on delete cascade,
  user_id uuid not null references public.app_users(id) on delete cascade,
  model jsonb not null default '{}'::jsonb,
  tracker jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (document_slug, user_id),
  constraint international_healthcare_dpr_user_state_model_chk check (jsonb_typeof(model) = 'object'),
  constraint international_healthcare_dpr_user_state_tracker_chk check (jsonb_typeof(tracker) = 'object')
);

create table if not exists public.international_healthcare_dpr_scenarios (
  id uuid primary key default gen_random_uuid(),
  document_slug text not null references public.international_healthcare_dpr_documents(slug) on delete cascade,
  user_id uuid not null references public.app_users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  model jsonb not null check (jsonb_typeof(model) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists international_healthcare_dpr_scenarios_user_idx
  on public.international_healthcare_dpr_scenarios(user_id, document_slug, updated_at desc);

create or replace function public.is_international_healthcare_dpr_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_users au
    left join public.international_healthcare_dpr_access da on da.user_id = au.id
    where au.auth_user_id = auth.uid()
      and au.status = 'active'
      and coalesce(au.is_locked, false) = false
      and au.deleted_at is null
      and (
        lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com')
        or (
          da.access_level = 'admin'
          and (da.expires_at is null or da.expires_at > now())
        )
      )
  );
$$;

create or replace function public.international_healthcare_dpr_access_level()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_international_healthcare_dpr_admin() then 'admin'
    else (
      select da.access_level
      from public.international_healthcare_dpr_access da
      join public.app_users au on au.id = da.user_id
      where au.auth_user_id = auth.uid()
        and au.status = 'active'
        and coalesce(au.is_locked, false) = false
        and au.deleted_at is null
        and (da.expires_at is null or da.expires_at > now())
      limit 1
    )
  end;
$$;

create or replace function public.get_international_healthcare_dpr_access_context()
returns table (
  user_id uuid,
  access_level text,
  is_admin boolean,
  can_print boolean,
  can_download boolean,
  document_exists boolean,
  document_locked boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select au.id
    from public.app_users au
    where au.auth_user_id = auth.uid()
      and au.status = 'active'
      and coalesce(au.is_locked, false) = false
      and au.deleted_at is null
    limit 1
  ),
  access_row as (
    select da.*
    from public.international_healthcare_dpr_access da
    join me on me.id = da.user_id
    where da.expires_at is null or da.expires_at > now()
  ),
  document_row as (
    select d.is_locked
    from public.international_healthcare_dpr_documents d
    where d.slug = 'international-healthcare-strategy'
  )
  select
    (select id from me),
    public.international_healthcare_dpr_access_level(),
    public.is_international_healthcare_dpr_admin(),
    case when public.is_international_healthcare_dpr_admin() then true else coalesce((select can_print from access_row), false) end,
    case when public.is_international_healthcare_dpr_admin() then true else coalesce((select can_download from access_row), false) end,
    exists(select 1 from document_row),
    coalesce((select is_locked from document_row), true);
$$;

create or replace function public.set_international_healthcare_dpr_access(
  p_email text,
  p_access_level text,
  p_can_print boolean default false,
  p_can_download boolean default false,
  p_expires_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_user public.app_users%rowtype;
begin
  if not public.is_international_healthcare_dpr_admin() then
    raise exception 'DPR administrator access required' using errcode = '42501';
  end if;
  if p_access_level not in ('viewer', 'contributor', 'admin') then
    raise exception 'Invalid DPR access level' using errcode = '22023';
  end if;

  select * into target_user
  from public.app_users
  where lower(trim(email)) = lower(trim(p_email))
    and status = 'active'
    and coalesce(is_locked, false) = false
    and deleted_at is null
  limit 1;

  if target_user.id is null then
    raise exception 'Active EMS user not found for %', p_email using errcode = 'P0002';
  end if;

  insert into public.international_healthcare_dpr_access (
    user_id, access_level, can_print, can_download, expires_at, granted_by, updated_at
  )
  values (
    target_user.id,
    case when lower(trim(target_user.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then 'admin' else p_access_level end,
    case when lower(trim(target_user.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then true else coalesce(p_can_print, false) end,
    case when lower(trim(target_user.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then true else coalesce(p_can_download, false) end,
    case when lower(trim(target_user.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then null else p_expires_at end,
    public.current_app_user_id(),
    now()
  )
  on conflict (user_id) do update
  set access_level = excluded.access_level,
      can_print = excluded.can_print,
      can_download = excluded.can_download,
      expires_at = excluded.expires_at,
      granted_by = excluded.granted_by,
      updated_at = now();
end;
$$;

create or replace function public.revoke_international_healthcare_dpr_access(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_international_healthcare_dpr_admin() then
    raise exception 'DPR administrator access required' using errcode = '42501';
  end if;
  if lower(trim(p_email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then
    raise exception 'Protected DPR administrators cannot be revoked' using errcode = '42501';
  end if;

  delete from public.international_healthcare_dpr_access da
  using public.app_users au
  where au.id = da.user_id
    and lower(trim(au.email)) = lower(trim(p_email));
end;
$$;

create or replace function public.list_international_healthcare_dpr_access()
returns table (
  email text,
  access_level text,
  can_print boolean,
  can_download boolean,
  expires_at timestamptz,
  protected_admin boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select au.email,
         case when lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then 'admin' else da.access_level end,
         case when lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then true else coalesce(da.can_print, false) end,
         case when lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then true else coalesce(da.can_download, false) end,
         case when lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') then null else da.expires_at end,
         lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com')
  from public.app_users au
  left join public.international_healthcare_dpr_access da on da.user_id = au.id
  where public.is_international_healthcare_dpr_admin()
    and au.status = 'active'
    and coalesce(au.is_locked, false) = false
    and au.deleted_at is null
    and (
      lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com')
      or da.user_id is not null
    )
  order by (lower(trim(au.email)) in ('prudhvi@varadanexus.com', 'admin@varadanexus.com')) desc,
           lower(au.email);
$$;

alter table public.international_healthcare_dpr_documents enable row level security;
alter table public.international_healthcare_dpr_access enable row level security;
alter table public.international_healthcare_dpr_user_state enable row level security;
alter table public.international_healthcare_dpr_scenarios enable row level security;
alter table public.international_healthcare_dpr_credentials enable row level security;

revoke all on table public.international_healthcare_dpr_documents from public, anon, authenticated;
revoke all on table public.international_healthcare_dpr_access from public, anon, authenticated;
revoke all on table public.international_healthcare_dpr_user_state from public, anon, authenticated;
revoke all on table public.international_healthcare_dpr_scenarios from public, anon, authenticated;
revoke all on table public.international_healthcare_dpr_credentials from public, anon, authenticated;

grant select, insert, update on table public.international_healthcare_dpr_documents to service_role;
grant select, insert, update, delete on table public.international_healthcare_dpr_access to service_role;
grant select, insert, update on table public.international_healthcare_dpr_user_state to service_role;
grant select, insert, update, delete on table public.international_healthcare_dpr_scenarios to service_role;

drop policy if exists dpr_documents_select on public.international_healthcare_dpr_documents;
create policy dpr_documents_select
on public.international_healthcare_dpr_documents for select
to authenticated
using (
  public.is_international_healthcare_dpr_admin()
  or (
    is_locked = false
    and public.international_healthcare_dpr_access_level() in ('viewer', 'contributor', 'admin')
  )
);

drop policy if exists dpr_documents_insert on public.international_healthcare_dpr_documents;
create policy dpr_documents_insert
on public.international_healthcare_dpr_documents for insert
to authenticated
with check (public.is_international_healthcare_dpr_admin());

drop policy if exists dpr_documents_update on public.international_healthcare_dpr_documents;
create policy dpr_documents_update
on public.international_healthcare_dpr_documents for update
to authenticated
using (public.is_international_healthcare_dpr_admin())
with check (public.is_international_healthcare_dpr_admin());

drop policy if exists dpr_access_select on public.international_healthcare_dpr_access;
create policy dpr_access_select
on public.international_healthcare_dpr_access for select
to authenticated
using (
  public.is_international_healthcare_dpr_admin()
  or user_id = public.current_app_user_id()
);

drop policy if exists dpr_access_admin_insert on public.international_healthcare_dpr_access;
create policy dpr_access_admin_insert
on public.international_healthcare_dpr_access for insert
to authenticated
with check (public.is_international_healthcare_dpr_admin());

drop policy if exists dpr_access_admin_update on public.international_healthcare_dpr_access;
create policy dpr_access_admin_update
on public.international_healthcare_dpr_access for update
to authenticated
using (public.is_international_healthcare_dpr_admin())
with check (public.is_international_healthcare_dpr_admin());

drop policy if exists dpr_access_admin_delete on public.international_healthcare_dpr_access;
create policy dpr_access_admin_delete
on public.international_healthcare_dpr_access for delete
to authenticated
using (public.is_international_healthcare_dpr_admin());

drop policy if exists dpr_state_own_select on public.international_healthcare_dpr_user_state;
create policy dpr_state_own_select
on public.international_healthcare_dpr_user_state for select
to authenticated
using (user_id = public.current_app_user_id() or public.is_international_healthcare_dpr_admin());

drop policy if exists dpr_state_own_insert on public.international_healthcare_dpr_user_state;
create policy dpr_state_own_insert
on public.international_healthcare_dpr_user_state for insert
to authenticated
with check (
  user_id = public.current_app_user_id()
  and public.international_healthcare_dpr_access_level() in ('contributor', 'admin')
);

drop policy if exists dpr_state_own_update on public.international_healthcare_dpr_user_state;
create policy dpr_state_own_update
on public.international_healthcare_dpr_user_state for update
to authenticated
using (user_id = public.current_app_user_id() or public.is_international_healthcare_dpr_admin())
with check (
  (user_id = public.current_app_user_id() and public.international_healthcare_dpr_access_level() in ('contributor', 'admin'))
  or public.is_international_healthcare_dpr_admin()
);

drop policy if exists dpr_scenarios_own_select on public.international_healthcare_dpr_scenarios;
create policy dpr_scenarios_own_select
on public.international_healthcare_dpr_scenarios for select
to authenticated
using (user_id = public.current_app_user_id() or public.is_international_healthcare_dpr_admin());

drop policy if exists dpr_scenarios_own_insert on public.international_healthcare_dpr_scenarios;
create policy dpr_scenarios_own_insert
on public.international_healthcare_dpr_scenarios for insert
to authenticated
with check (
  user_id = public.current_app_user_id()
  and public.international_healthcare_dpr_access_level() in ('contributor', 'admin')
);

drop policy if exists dpr_scenarios_own_update on public.international_healthcare_dpr_scenarios;
create policy dpr_scenarios_own_update
on public.international_healthcare_dpr_scenarios for update
to authenticated
using (user_id = public.current_app_user_id() or public.is_international_healthcare_dpr_admin())
with check (
  (user_id = public.current_app_user_id() and public.international_healthcare_dpr_access_level() in ('contributor', 'admin'))
  or public.is_international_healthcare_dpr_admin()
);

drop policy if exists dpr_scenarios_own_delete on public.international_healthcare_dpr_scenarios;
create policy dpr_scenarios_own_delete
on public.international_healthcare_dpr_scenarios for delete
to authenticated
using (user_id = public.current_app_user_id() or public.is_international_healthcare_dpr_admin());

-- Local-session API used by the public loader. The opaque EMS session token is
-- validated on every call; no Supabase Auth session or direct table grant is used.
create or replace function public.international_healthcare_dpr_local_api(
  p_session_token text,
  p_action text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  actor record;
  target_user record;
  doc record;
  actor_email text;
  level text;
  admin_access boolean := false;
  can_print_value boolean := false;
  can_download_value boolean := false;
  expires_value timestamptz;
  result jsonb;
begin
  select * into actor from public.ems_local_validate_session(p_session_token) limit 1;
  if actor.app_user_id is null then raise exception 'Invalid or expired DPR session' using errcode = '28000'; end if;
  actor_email := lower(trim(actor.email));
  admin_access := actor_email in ('prudhvi@varadanexus.com', 'admin@varadanexus.com') or exists (
    select 1 from public.international_healthcare_dpr_access a
    where a.user_id = actor.app_user_id and a.access_level = 'admin'
      and (a.expires_at is null or a.expires_at > now())
  );
  if admin_access then level := 'admin';
  else
    select a.access_level, a.can_print, a.can_download
      into level, can_print_value, can_download_value
    from public.international_healthcare_dpr_access a
    where a.user_id = actor.app_user_id and (a.expires_at is null or a.expires_at > now());
  end if;
  if admin_access then can_print_value := true; can_download_value := true; end if;

  if p_action = 'context' then
    select jsonb_build_object(
      'user_id', actor.app_user_id,
      'email', actor.email,
      'display_name', actor.display_name,
      'access_level', level,
      'is_admin', admin_access,
      'can_print', can_print_value,
      'can_download', can_download_value,
      'must_change_password', coalesce((select c.must_change_password from public.international_healthcare_dpr_credentials c where c.user_id = actor.app_user_id), false),
      'document_exists', exists(select 1 from public.international_healthcare_dpr_documents d where d.slug = 'international-healthcare-strategy'),
      'document_locked', coalesce((select d.is_locked from public.international_healthcare_dpr_documents d where d.slug = 'international-healthcare-strategy'), true)
    ) into result;
    return result;
  end if;

  if level is null then raise exception 'DPR access has not been assigned' using errcode = '42501'; end if;

  if p_action = 'document' then
    select * into doc from public.international_healthcare_dpr_documents d where d.slug = 'international-healthcare-strategy';
    if doc.slug is null then return null; end if;
    if doc.is_locked and not admin_access then raise exception 'DPR is locked by an administrator' using errcode = '42501'; end if;
    return to_jsonb(doc) - 'updated_by';
  elsif p_action = 'state' then
    return coalesce((select jsonb_build_object('model', s.model, 'tracker', s.tracker) from public.international_healthcare_dpr_user_state s where s.document_slug = 'international-healthcare-strategy' and s.user_id = actor.app_user_id), jsonb_build_object('model','{}'::jsonb,'tracker','{}'::jsonb));
  elsif p_action = 'save_state' then
    if level not in ('contributor','admin') then raise exception 'Contributor access is required' using errcode = '42501'; end if;
    insert into public.international_healthcare_dpr_user_state(document_slug,user_id,model,tracker,updated_at)
    values ('international-healthcare-strategy', actor.app_user_id, coalesce(p_payload->'model','{}'::jsonb), coalesce(p_payload->'tracker','{}'::jsonb), now())
    on conflict (document_slug,user_id) do update set model=excluded.model,tracker=excluded.tracker,updated_at=now();
    return jsonb_build_object('ok',true);
  end if;

  if not admin_access then raise exception 'DPR administrator access required' using errcode = '42501'; end if;

  if p_action = 'upload_document' then
    if length(coalesce(p_payload->>'html','')) not between 1000 and 2000000 then raise exception 'Invalid DPR document'; end if;
    insert into public.international_healthcare_dpr_documents(slug,document_html,version,is_locked,updated_by,updated_at)
    values ('international-healthcare-strategy',p_payload->>'html',1,true,actor.app_user_id,now())
    on conflict (slug) do update set document_html=excluded.document_html,version=public.international_healthcare_dpr_documents.version+1,is_locked=true,updated_by=actor.app_user_id,updated_at=now();
    return jsonb_build_object('ok',true);
  elsif p_action = 'set_lock' then
    update public.international_healthcare_dpr_documents set is_locked=coalesce((p_payload->>'locked')::boolean,true),updated_by=actor.app_user_id,updated_at=now() where slug='international-healthcare-strategy';
    return jsonb_build_object('ok',true);
  elsif p_action = 'list_access' then
    return coalesce((select jsonb_agg(jsonb_build_object(
      'email',au.email,
      'access_level',case when lower(trim(au.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then 'admin' else a.access_level end,
      'can_print',case when lower(trim(au.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then true else coalesce(a.can_print,false) end,
      'can_download',case when lower(trim(au.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then true else coalesce(a.can_download,false) end,
      'expires_at',case when lower(trim(au.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then null else a.expires_at end,
      'protected_admin',lower(trim(au.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com')
    ) order by lower(au.email)) from public.app_users au left join public.international_healthcare_dpr_access a on a.user_id=au.id where au.deleted_at is null and (a.user_id is not null or lower(trim(au.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com'))),'[]'::jsonb);
  elsif p_action = 'set_access' then
    select * into target_user from public.app_users au where lower(trim(au.email))=lower(trim(p_payload->>'email')) and au.deleted_at is null limit 1;
    if target_user.id is null then raise exception 'No active EMS user exists for that email'; end if;
    if coalesce(p_payload->>'access_level','') not in ('viewer','contributor','admin') then raise exception 'Invalid DPR access level'; end if;
    expires_value := nullif(p_payload->>'expires_at','')::timestamptz;
    insert into public.international_healthcare_dpr_access(user_id,access_level,can_print,can_download,expires_at,granted_by,updated_at)
    values (target_user.id,
      case when lower(trim(target_user.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then 'admin' else p_payload->>'access_level' end,
      case when lower(trim(target_user.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then true else coalesce((p_payload->>'can_print')::boolean,false) end,
      case when lower(trim(target_user.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then true else coalesce((p_payload->>'can_download')::boolean,false) end,
      case when lower(trim(target_user.email)) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then null else expires_value end,
      actor.app_user_id,now())
    on conflict (user_id) do update set access_level=excluded.access_level,can_print=excluded.can_print,can_download=excluded.can_download,expires_at=excluded.expires_at,granted_by=actor.app_user_id,updated_at=now();
    return jsonb_build_object('ok',true);
  elsif p_action = 'revoke_access' then
    if lower(trim(p_payload->>'email')) in ('prudhvi@varadanexus.com','admin@varadanexus.com') then raise exception 'Protected DPR administrators cannot be revoked'; end if;
    delete from public.international_healthcare_dpr_access a using public.app_users au where a.user_id=au.id and lower(trim(au.email))=lower(trim(p_payload->>'email'));
    return jsonb_build_object('ok',true);
  end if;
  raise exception 'Unknown DPR action';
end;
$$;

revoke all on function public.international_healthcare_dpr_local_api(text,text,jsonb) from public;
grant execute on function public.international_healthcare_dpr_local_api(text,text,jsonb) to anon, authenticated, service_role;

revoke all on function public.is_international_healthcare_dpr_admin() from public, anon;
revoke all on function public.international_healthcare_dpr_access_level() from public, anon;
revoke all on function public.get_international_healthcare_dpr_access_context() from public, anon;
revoke all on function public.set_international_healthcare_dpr_access(text, text, boolean, boolean, timestamptz) from public, anon;
revoke all on function public.revoke_international_healthcare_dpr_access(text) from public, anon;
revoke all on function public.list_international_healthcare_dpr_access() from public, anon;

grant execute on function public.is_international_healthcare_dpr_admin() to service_role;
grant execute on function public.international_healthcare_dpr_access_level() to service_role;
grant execute on function public.get_international_healthcare_dpr_access_context() to service_role;
grant execute on function public.set_international_healthcare_dpr_access(text, text, boolean, boolean, timestamptz) to service_role;
grant execute on function public.revoke_international_healthcare_dpr_access(text) to service_role;
grant execute on function public.list_international_healthcare_dpr_access() to service_role;

comment on table public.international_healthcare_dpr_documents is
  'RLS-protected DPR HTML. Public Git must contain only the locked loader shell.';
comment on function public.is_international_healthcare_dpr_admin() is
  'DPR administrators: protected accounts prudhvi@varadanexus.com and admin@varadanexus.com, plus explicitly granted DPR admins.';

notify pgrst, 'reload schema';

commit;
