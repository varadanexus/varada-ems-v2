alter table public.international_healthcare_brand_candidates
  add column if not exists candidate_record jsonb not null default '{}'::jsonb,
  add column if not exists record_version integer not null default 1,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.international_healthcare_brand_candidates
  drop constraint if exists international_healthcare_brand_candidates_candidate_record_check;
alter table public.international_healthcare_brand_candidates
  add constraint international_healthcare_brand_candidates_candidate_record_check
  check (jsonb_typeof(candidate_record) = 'object');

create table if not exists public.international_healthcare_brand_candidate_events (
  id bigint generated always as identity primary key,
  document_slug text not null default 'international-healthcare-strategy',
  candidate_id text not null check (candidate_id ~ '^VN-BR-[0-9]{4,}$'),
  event_type text not null check (char_length(event_type) between 1 and 80),
  previous_record jsonb,
  current_record jsonb,
  actor_app_user_id uuid,
  actor_dpr_account_id uuid,
  actor_email text,
  created_at timestamptz not null default now(),
  check (previous_record is null or jsonb_typeof(previous_record) = 'object'),
  check (current_record is null or jsonb_typeof(current_record) = 'object')
);

create index if not exists international_healthcare_brand_candidate_events_lookup_idx
  on public.international_healthcare_brand_candidate_events(document_slug,candidate_id,created_at desc);

create table if not exists public.international_healthcare_brand_workspace_state (
  document_slug text not null default 'international-healthcare-strategy',
  actor_key text not null,
  workspace_state jsonb not null default '{}'::jsonb check (jsonb_typeof(workspace_state) = 'object'),
  updated_by_app_user_id uuid,
  updated_by_dpr_account_id uuid,
  updated_at timestamptz not null default now(),
  primary key (document_slug,actor_key)
);

alter table public.international_healthcare_brand_candidate_events enable row level security;
alter table public.international_healthcare_brand_workspace_state enable row level security;

revoke all on table public.international_healthcare_brand_candidate_events from anon, authenticated;
revoke all on table public.international_healthcare_brand_workspace_state from anon, authenticated;
grant all on table public.international_healthcare_brand_candidate_events to service_role;
grant all on table public.international_healthcare_brand_workspace_state to service_role;
grant usage, select on sequence public.international_healthcare_brand_candidate_events_id_seq to service_role;

comment on column public.international_healthcare_brand_candidates.candidate_record is
  'Authoritative full Brand Discovery candidate record. Browser storage is not a source of truth.';
comment on table public.international_healthcare_brand_candidate_events is
  'Append-only audit history for candidate record mutations made through the protected DPR.';
comment on table public.international_healthcare_brand_workspace_state is
  'Per-user DPR naming workspace preferences stored centrally rather than in browser storage.';

