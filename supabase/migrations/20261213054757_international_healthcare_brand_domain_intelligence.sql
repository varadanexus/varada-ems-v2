-- International Healthcare DPR: secure Hostinger-backed domain intelligence.
-- Candidate research remains in the protected DPR execution state. These tables
-- store only registrar verification, queue, monitoring and audit information.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists supabase_vault with schema vault;

create table if not exists public.international_healthcare_brand_domain_verifications (
  id uuid primary key default gen_random_uuid(),
  document_slug text not null default 'international-healthcare-strategy',
  candidate_id text not null check (candidate_id ~ '^VN-BR-[0-9]{4,}$'),
  candidate_name text not null check (char_length(candidate_name) between 1 and 100),
  domain text not null check (domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.(com|in)$'),
  tld text not null check (tld in ('com','in')),
  request_id uuid not null,
  source text not null default 'Hostinger API',
  registrar text not null default 'Hostinger',
  outcome text not null check (outcome in ('available','unavailable','restricted','failed')),
  is_available boolean,
  is_premium boolean,
  restriction text,
  first_year_price numeric(14,2),
  standard_price numeric(14,2),
  renewal_price numeric(14,2),
  premium_price numeric(14,2),
  tax_amount numeric(14,2),
  total_payable numeric(14,2),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  registration_period integer,
  registration_period_unit text,
  purchase_eligible boolean,
  promotion_discount numeric(14,2),
  price_source text,
  response_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(response_snapshot)='object'),
  error_code text,
  error_message text,
  actor_app_user_id uuid,
  actor_dpr_account_id uuid,
  actor_email text,
  verification_mode text not null default 'manual' check (verification_mode in ('manual','bulk','scheduled','retry')),
  verified_at timestamptz not null default clock_timestamp(),
  created_at timestamptz not null default now(),
  constraint international_healthcare_brand_domain_verifications_candidate_domain_key unique (request_id, candidate_id, domain)
);

create index if not exists international_healthcare_brand_domain_verifications_candidate_idx
  on public.international_healthcare_brand_domain_verifications(candidate_id, verified_at desc);
create index if not exists international_healthcare_brand_domain_verifications_domain_idx
  on public.international_healthcare_brand_domain_verifications(domain, verified_at desc);
create index if not exists international_healthcare_brand_domain_verifications_outcome_idx
  on public.international_healthcare_brand_domain_verifications(outcome, verified_at desc);

create table if not exists public.international_healthcare_brand_domain_current (
  document_slug text not null default 'international-healthcare-strategy',
  candidate_id text not null check (candidate_id ~ '^VN-BR-[0-9]{4,}$'),
  candidate_name text not null check (char_length(candidate_name) between 1 and 100),
  domain text not null check (domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.(com|in)$'),
  tld text not null check (tld in ('com','in')),
  verification_id uuid not null references public.international_healthcare_brand_domain_verifications(id) on delete restrict,
  source text not null default 'Hostinger API',
  registrar text not null default 'Hostinger',
  status text not null check (status in ('available','unavailable','restricted')),
  is_available boolean not null,
  is_premium boolean,
  restriction text,
  first_year_price numeric(14,2),
  standard_price numeric(14,2),
  renewal_price numeric(14,2),
  premium_price numeric(14,2),
  tax_amount numeric(14,2),
  total_payable numeric(14,2),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  registration_period integer,
  registration_period_unit text,
  purchase_eligible boolean,
  promotion_discount numeric(14,2),
  price_source text,
  verified_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (document_slug, candidate_id, tld),
  unique (document_slug, domain)
);

create index if not exists international_healthcare_brand_domain_current_status_idx
  on public.international_healthcare_brand_domain_current(status, verified_at desc);
create index if not exists international_healthcare_brand_domain_current_candidate_idx
  on public.international_healthcare_brand_domain_current(candidate_id);

create table if not exists public.international_healthcare_brand_candidates (
  document_slug text not null default 'international-healthcare-strategy',
  candidate_id text not null check (candidate_id ~ '^VN-BR-[0-9]{4,}$'),
  candidate_name text not null check (char_length(candidate_name) between 1 and 100),
  com_domain text not null check (com_domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.com$'),
  in_domain text not null check (in_domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.in$'),
  candidate_status text not null default 'Awaiting review',
  is_active boolean not null default true,
  is_shortlisted boolean not null default false,
  is_approved boolean not null default false,
  synced_by_app_user_id uuid,
  synced_by_dpr_account_id uuid,
  synced_at timestamptz not null default now(),
  primary key (document_slug,candidate_id),
  unique (document_slug,com_domain),
  unique (document_slug,in_domain)
);

create index if not exists international_healthcare_brand_candidates_monitoring_idx
  on public.international_healthcare_brand_candidates(is_active,is_shortlisted,is_approved,synced_at desc);

create table if not exists public.international_healthcare_brand_domain_jobs (
  id uuid primary key default gen_random_uuid(),
  document_slug text not null default 'international-healthcare-strategy',
  scope text not null default 'selected',
  status text not null default 'queued' check (status in ('queued','processing','paused','completed','cancelled','failed')),
  tlds text[] not null default array['com','in']::text[] check (tlds <@ array['com','in']::text[] and cardinality(tlds)>0),
  total_items integer not null default 0 check (total_items>=0),
  processed_items integer not null default 0 check (processed_items>=0),
  successful_items integer not null default 0 check (successful_items>=0),
  failed_items integer not null default 0 check (failed_items>=0),
  skipped_items integer not null default 0 check (skipped_items>=0),
  created_by_app_user_id uuid,
  created_by_dpr_account_id uuid,
  created_by_email text,
  options jsonb not null default '{}'::jsonb check (jsonb_typeof(options)='object'),
  started_at timestamptz,
  completed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists international_healthcare_brand_domain_jobs_status_idx
  on public.international_healthcare_brand_domain_jobs(status, created_at);

create table if not exists public.international_healthcare_brand_domain_job_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.international_healthcare_brand_domain_jobs(id) on delete cascade,
  candidate_id text not null check (candidate_id ~ '^VN-BR-[0-9]{4,}$'),
  candidate_name text not null check (char_length(candidate_name) between 1 and 100),
  domain text not null check (domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.(com|in)$'),
  tld text not null check (tld in ('com','in')),
  status text not null default 'queued' check (status in ('queued','processing','succeeded','failed','skipped','cancelled')),
  attempts integer not null default 0 check (attempts>=0),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  verification_id uuid references public.international_healthcare_brand_domain_verifications(id) on delete set null,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, candidate_id, tld)
);

create index if not exists international_healthcare_brand_domain_job_items_queue_idx
  on public.international_healthcare_brand_domain_job_items(status, next_attempt_at, created_at);

create table if not exists public.international_healthcare_brand_domain_monitoring_settings (
  document_slug text primary key default 'international-healthcare-strategy',
  enabled boolean not null default false,
  shortlist_interval_hours integer not null default 24 check (shortlist_interval_hours between 1 and 720),
  approved_interval_hours integer not null default 24 check (approved_interval_hours between 1 and 720),
  active_interval_hours integer not null default 168 check (active_interval_hours between 1 and 2160),
  freshness_threshold_hours integer not null default 168 check (freshness_threshold_hours between 1 and 2160),
  maximum_daily_requests integer not null default 500 check (maximum_daily_requests between 1 and 10000),
  batch_size integer not null default 8 check (batch_size between 1 and 25),
  preferred_currency text not null default 'INR' check (preferred_currency ~ '^[A-Z]{3}$'),
  price_change_threshold_percent numeric(7,2) not null default 10 check (price_change_threshold_percent between 0 and 1000),
  monitoring_scope jsonb not null default '{"shortlisted":true,"approved":true,"active":true}'::jsonb check (jsonb_typeof(monitoring_scope)='object'),
  updated_by_app_user_id uuid,
  updated_by_dpr_account_id uuid,
  updated_at timestamptz not null default now()
);

insert into public.international_healthcare_brand_domain_monitoring_settings(document_slug)
values ('international-healthcare-strategy') on conflict (document_slug) do nothing;

create table if not exists public.international_healthcare_brand_domain_notifications (
  id uuid primary key default gen_random_uuid(),
  document_slug text not null default 'international-healthcare-strategy',
  candidate_id text not null check (candidate_id ~ '^VN-BR-[0-9]{4,}$'),
  domain text not null,
  event_type text not null check (event_type in ('became_available','became_unavailable','registration_price_changed','renewal_price_changed','premium_status_changed','shortlisted_domain_lost','api_connection_failed')),
  severity text not null default 'info' check (severity in ('info','warning','critical')),
  previous_value jsonb,
  current_value jsonb,
  verification_id uuid references public.international_healthcare_brand_domain_verifications(id) on delete set null,
  acknowledged_at timestamptz,
  acknowledged_by_app_user_id uuid,
  acknowledged_by_dpr_account_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists international_healthcare_brand_domain_notifications_unread_idx
  on public.international_healthcare_brand_domain_notifications(created_at desc) where acknowledged_at is null;

create table if not exists public.international_healthcare_brand_domain_api_usage (
  id bigint generated always as identity primary key,
  request_id uuid not null,
  endpoint text not null,
  request_count integer not null default 1 check (request_count>0),
  http_status integer,
  duration_ms integer,
  correlation_id text,
  error_code text,
  occurred_at timestamptz not null default clock_timestamp()
);

create index if not exists international_healthcare_brand_domain_api_usage_recent_idx
  on public.international_healthcare_brand_domain_api_usage(occurred_at desc);

create table if not exists public.international_healthcare_brand_domain_locks (
  domain text primary key,
  owner_token text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.international_healthcare_brand_domain_catalog_cache (
  tld text primary key check (tld in ('com','in')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object'),
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.international_healthcare_brand_domain_internal_config (
  config_key text primary key,
  secret_hash text not null check (secret_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.international_healthcare_brand_touch_updated_at()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at=now(); return new; end;
$$;

drop trigger if exists international_healthcare_brand_current_touch on public.international_healthcare_brand_domain_current;
create trigger international_healthcare_brand_current_touch before update on public.international_healthcare_brand_domain_current
for each row execute function public.international_healthcare_brand_touch_updated_at();
drop trigger if exists international_healthcare_brand_jobs_touch on public.international_healthcare_brand_domain_jobs;
create trigger international_healthcare_brand_jobs_touch before update on public.international_healthcare_brand_domain_jobs
for each row execute function public.international_healthcare_brand_touch_updated_at();
drop trigger if exists international_healthcare_brand_job_items_touch on public.international_healthcare_brand_domain_job_items;
create trigger international_healthcare_brand_job_items_touch before update on public.international_healthcare_brand_domain_job_items
for each row execute function public.international_healthcare_brand_touch_updated_at();

create or replace function public.international_healthcare_brand_immutable_verification()
returns trigger language plpgsql set search_path=public as $$
begin raise exception 'Domain verification history is append-only'; end;
$$;
drop trigger if exists international_healthcare_brand_verification_immutable on public.international_healthcare_brand_domain_verifications;
create trigger international_healthcare_brand_verification_immutable before update or delete on public.international_healthcare_brand_domain_verifications
for each row execute function public.international_healthcare_brand_immutable_verification();

create or replace function public.international_healthcare_brand_claim_lock(p_domain text,p_owner_token text,p_ttl_seconds integer default 90)
returns boolean language plpgsql security definer set search_path=public as $$
declare claimed boolean:=false;
begin
  delete from public.international_healthcare_brand_domain_locks where expires_at<=now();
  insert into public.international_healthcare_brand_domain_locks(domain,owner_token,expires_at)
  values(lower(p_domain),p_owner_token,now()+make_interval(secs=>greatest(15,least(p_ttl_seconds,300))))
  on conflict(domain) do update set owner_token=excluded.owner_token,expires_at=excluded.expires_at,created_at=now()
  where public.international_healthcare_brand_domain_locks.expires_at<=now();
  select owner_token=p_owner_token into claimed from public.international_healthcare_brand_domain_locks where domain=lower(p_domain);
  return coalesce(claimed,false);
end;
$$;

create or replace function public.international_healthcare_brand_release_lock(p_domain text,p_owner_token text)
returns void language sql security definer set search_path=public as $$
  delete from public.international_healthcare_brand_domain_locks where domain=lower(p_domain) and owner_token=p_owner_token;
$$;

create or replace function public.international_healthcare_brand_claim_job_items(p_limit integer,p_worker text)
returns setof public.international_healthcare_brand_domain_job_items
language plpgsql security definer set search_path=public as $$
begin
  return query
  with claimed as (
    select i.id from public.international_healthcare_brand_domain_job_items i
    join public.international_healthcare_brand_domain_jobs j on j.id=i.job_id
    where i.status='queued' and i.next_attempt_at<=now() and j.status in ('queued','processing')
    order by i.created_at for update of i skip locked limit greatest(1,least(p_limit,25))
  ), updated as (
    update public.international_healthcare_brand_domain_job_items i
    set status='processing',locked_at=now(),locked_by=left(p_worker,120),attempts=i.attempts+1
    from claimed where i.id=claimed.id returning i.*
  )
  select * from updated;
end;
$$;

create or replace function public.international_healthcare_brand_refresh_job(p_job_id uuid)
returns public.international_healthcare_brand_domain_jobs
language plpgsql security definer set search_path=public as $$
declare result public.international_healthcare_brand_domain_jobs;
begin
  update public.international_healthcare_brand_domain_jobs j set
    total_items=(select count(*) from public.international_healthcare_brand_domain_job_items where job_id=j.id),
    processed_items=(select count(*) from public.international_healthcare_brand_domain_job_items where job_id=j.id and status in ('succeeded','failed','skipped','cancelled')),
    successful_items=(select count(*) from public.international_healthcare_brand_domain_job_items where job_id=j.id and status='succeeded'),
    failed_items=(select count(*) from public.international_healthcare_brand_domain_job_items where job_id=j.id and status='failed'),
    skipped_items=(select count(*) from public.international_healthcare_brand_domain_job_items where job_id=j.id and status in ('skipped','cancelled')),
    status=case
      when j.status in ('paused','cancelled','failed') then j.status
      when not exists(select 1 from public.international_healthcare_brand_domain_job_items where job_id=j.id and status in ('queued','processing')) then 'completed'
      else 'processing' end,
    started_at=coalesce(j.started_at,now()),
    completed_at=case when not exists(select 1 from public.international_healthcare_brand_domain_job_items where job_id=j.id and status in ('queued','processing')) then coalesce(j.completed_at,now()) else null end
  where j.id=p_job_id returning * into result;
  return result;
end;
$$;

alter table public.international_healthcare_brand_domain_verifications enable row level security;
alter table public.international_healthcare_brand_domain_current enable row level security;
alter table public.international_healthcare_brand_candidates enable row level security;
alter table public.international_healthcare_brand_domain_jobs enable row level security;
alter table public.international_healthcare_brand_domain_job_items enable row level security;
alter table public.international_healthcare_brand_domain_monitoring_settings enable row level security;
alter table public.international_healthcare_brand_domain_notifications enable row level security;
alter table public.international_healthcare_brand_domain_api_usage enable row level security;
alter table public.international_healthcare_brand_domain_locks enable row level security;
alter table public.international_healthcare_brand_domain_catalog_cache enable row level security;
alter table public.international_healthcare_brand_domain_internal_config enable row level security;

revoke all on public.international_healthcare_brand_domain_verifications, public.international_healthcare_brand_domain_current,
  public.international_healthcare_brand_candidates,
  public.international_healthcare_brand_domain_jobs, public.international_healthcare_brand_domain_job_items,
  public.international_healthcare_brand_domain_monitoring_settings, public.international_healthcare_brand_domain_notifications,
  public.international_healthcare_brand_domain_api_usage, public.international_healthcare_brand_domain_locks,
  public.international_healthcare_brand_domain_catalog_cache, public.international_healthcare_brand_domain_internal_config
from anon, authenticated;
grant all on public.international_healthcare_brand_domain_verifications, public.international_healthcare_brand_domain_current,
  public.international_healthcare_brand_candidates,
  public.international_healthcare_brand_domain_jobs, public.international_healthcare_brand_domain_job_items,
  public.international_healthcare_brand_domain_monitoring_settings, public.international_healthcare_brand_domain_notifications,
  public.international_healthcare_brand_domain_api_usage, public.international_healthcare_brand_domain_locks,
  public.international_healthcare_brand_domain_catalog_cache, public.international_healthcare_brand_domain_internal_config
to service_role;
grant usage, select on sequence public.international_healthcare_brand_domain_api_usage_id_seq to service_role;

revoke all on function public.international_healthcare_brand_claim_lock(text,text,integer) from public,anon,authenticated;
revoke all on function public.international_healthcare_brand_release_lock(text,text) from public,anon,authenticated;
revoke all on function public.international_healthcare_brand_claim_job_items(integer,text) from public,anon,authenticated;
revoke all on function public.international_healthcare_brand_refresh_job(uuid) from public,anon,authenticated;
grant execute on function public.international_healthcare_brand_claim_lock(text,text,integer) to service_role;
grant execute on function public.international_healthcare_brand_release_lock(text,text) to service_role;
grant execute on function public.international_healthcare_brand_claim_job_items(integer,text) to service_role;
grant execute on function public.international_healthcare_brand_refresh_job(uuid) to service_role;

do $$
declare generated_secret text; existing_hash text;
begin
  select secret_hash into existing_hash from public.international_healthcare_brand_domain_internal_config where config_key='cron_secret_sha256';
  if existing_hash is null then
    generated_secret:=encode(gen_random_bytes(32),'hex');
    perform vault.create_secret(generated_secret,'international_healthcare_brand_domain_cron','Restricted token for the domain intelligence queue worker');
    insert into public.international_healthcare_brand_domain_internal_config(config_key,secret_hash)
    values('cron_secret_sha256',encode(digest(convert_to(generated_secret,'UTF8'),'sha256'),'hex'));
  end if;
end $$;

do $$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname='international-healthcare-brand-domain-queue';
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule(
    'international-healthcare-brand-domain-queue','*/5 * * * *',
    $job$select net.http_post(
      url:='https://ftejxcycoiagbslnzaab.supabase.co/functions/v1/hostinger-domain-intelligence',
      headers:=jsonb_build_object('Content-Type','application/json','x-brand-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='international_healthcare_brand_domain_cron' order by created_at desc limit 1)),
      body:='{"action":"process-queue"}'::jsonb,
      timeout_milliseconds:=55000
    );$job$
  );
end $$;

comment on table public.international_healthcare_brand_domain_verifications is 'Append-only Hostinger and manual domain verification evidence for the protected International Healthcare DPR.';
comment on table public.international_healthcare_brand_domain_current is 'Latest successful registrar result per candidate and TLD. Failed checks never overwrite this table.';
comment on table public.international_healthcare_brand_domain_jobs is 'Persistent bulk domain verification jobs processed by the secured Edge Function queue worker.';

