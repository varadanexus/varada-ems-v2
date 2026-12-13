# International Healthcare DPR - Brand Discovery integration

## Production architecture

- Supabase project: `VARADA EMS 2.0` (`ftejxcycoiagbslnzaab`)
- Protected DPR document: `public.international_healthcare_dpr_documents`
- Document slug: `international-healthcare-strategy`
- Published document version: `36`
- Published document SHA-256: `cf81e7bbcb5ea18b67e8910d4d445393f033f1fc908306311d08a7f03dbb2899`
- Edge Function: `hostinger-domain-intelligence`, version `3`
- The existing `sandbox="allow-scripts allow-modals"`, CSP, authentication, watermarking, permissions, print controls and access restrictions remain unchanged.

## Database-first persistence

The Brand Discovery workspace does not use browser storage as its source of truth. Candidate records, researcher and management scoring, decisions, comments, status, monitoring metadata, domain evidence, and per-user workspace preferences are stored in Supabase.

The implementation uses:

- `international_healthcare_brand_candidates` for the authoritative full candidate JSON record and monitoring metadata.
- `international_healthcare_brand_candidate_events` for append-only candidate change history.
- `international_healthcare_brand_workspace_state` for protected per-user filters and workspace preferences.
- `international_healthcare_brand_domain_verifications` for append-only Hostinger responses.
- `international_healthcare_brand_domain_current` for the latest successful `.com` and `.in` result.
- Persistent job, job-item, monitoring-settings, notification, API-usage, lock, and catalogue-cache tables for bulk checks and scheduled monitoring.

All Brand Discovery tables have RLS enabled, direct `anon`/`authenticated` access revoked, and service-role-only database access. The Edge Function validates the existing protected DPR session and contributor/admin permissions before writes.

## Hostinger domain intelligence

- Exact `.com` and `.in` availability is retrieved server-side from Hostinger.
- Standard catalogue registration and renewal pricing is stored when Hostinger returns it.
- Premium status is stored from the availability response.
- Taxes and domain-specific premium prices remain explicitly unavailable because the API does not expose them.
- Failures append audit history and never overwrite a previous successful current result.
- Bulk checks use a persistent Supabase queue with pause, resume, cancel, retry and scheduled worker support.
- No purchase, payment, DNS, registration, or reservation action is implemented.

## Candidate workspace

Selecting a candidate name opens a responsive modal with seven sections: overview, domain intelligence, trademark and commercial research, scoring, management, visual identity, and centralized history. The list view stays compact, while full details remain in the modal.

Current verified database state on 13 December 2026:

- 508 unique candidate records.
- 508 candidates with non-zero subjective researcher ratings.
- 10 candidates with recorded management decisions.
- 9 shortlisted candidates and 1 visual-identity request.
- Existing management records are retained; archive actions never delete candidate history.
- `livunet.com` and `livunet.in` were live-verified through Hostinger and stored with INR first-year and standard renewal catalogue pricing.

Creative scores are subjective branding assessments, not measured consumer research. Domain availability and acceptable pricing remain mandatory gates, and trademark conflicts remain independent exclusion criteria.

## Database-authoritative registry

The protected Supabase candidate table is the sole source of truth for the naming register. The DPR no longer recreates historical embedded seed candidates when a record has been removed by management.

The 13 December 2026 management reset retains the 10 shortlisted records and adds 490 new, unique, meaning-led candidates beginning with L, V, R, N or S. Every newly generated name is 8-10 letters long, has non-zero provisional researcher ratings, and keeps both `.com` and `.in` explicitly marked as unverified until a live Hostinger check is completed. The active register contains exactly 500 unique names.

## Release preparation

The release builder replaces only the embedded Brand Discovery CSS and JavaScript inside a controlled DPR file. It does not connect to Supabase:

```powershell
node scripts/prepare-international-healthcare-brand-discovery-release.cjs `
  .\.tmp\international-healthcare-brand-discovery-v36.html `
  .\.tmp\international-healthcare-domain-intelligence-v37.html
```

The outer protected page provides a narrow postMessage bridge for approved Brand Discovery actions. The DPR iframe never receives the protected session token or the Hostinger secret.
