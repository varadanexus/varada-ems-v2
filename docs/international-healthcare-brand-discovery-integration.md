# International Healthcare DPR - Brand Discovery integration

## Production architecture

- Supabase project: `VARADA EMS 2.0` (`ftejxcycoiagbslnzaab`)
- Protected DPR document: `public.international_healthcare_dpr_documents`
- Document slug: `international-healthcare-strategy`
- Published document version: `39`
- Published document SHA-256: `708bad8ca30b2eb838847e997d902597882bb89d09bb09781a746fdbd8cfa4c7`
- Edge Function: `hostinger-domain-intelligence`, version `4`
- The existing `sandbox="allow-scripts allow-modals"`, CSP, authentication, permissions, print controls and access restrictions remain unchanged.
- The protected DPR wrapper adds a repeating `CONFIDENTIAL` watermark paired with the signed-in user's identity. The same attribution remains visible in presentation, print/PDF and protected downloaded copies.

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
- The worker processes up to 25 queued domain items per invocation, checks three candidate groups concurrently, and is scheduled every minute.
- The DPR automatically polls active jobs every four seconds so progress and final availability refresh without a manual page reload.
- Candidate-form checks render compact inline `.com available` and `.in available` status chips beside the check control.
- No purchase, payment, DNS, registration, or reservation action is implemented.

## Candidate workspace

Selecting a candidate name opens a responsive modal with seven sections: overview, domain intelligence, trademark and commercial research, scoring, management, visual identity, and centralized history. The list view stays compact, while full details remain in the modal.

Current verified database state on 13 December 2026:

- 500 unique candidate records.
- 500 candidates with non-zero subjective researcher ratings.
- 32 shortlisted candidate names and management decisions preserved.
- 245 new single-word acronym candidates, with 49 names each beginning with L, V, R, N and S.
- All 245 new candidates are 8-10 letters long and include a full healthcare-oriented acronym expansion and brand meaning.
- All 490 exact domains for the new candidates (`.com` and `.in`) were live-checked as available and recorded with immutable verification evidence and current-domain rows.
- A comprehensive exact-domain audit permanently removed 63 non-shortlisted candidates with only one available domain and 11 non-shortlisted candidates that failed the two-domain gate. They were replaced one-for-one with 74 unique single-word acronym candidates whose exact `.com` and `.in` were both live-verified as available.
- All 468 non-shortlisted candidates now have both exact domains available in current verification evidence. Across the full register, 493 of 500 candidates have both domains available; the remaining seven are protected shortlisted names retained under the founder's explicit instruction.
- Domain-current integrity was checked against each candidate's exact stored `.com` and `.in`; no mismatched current-domain rows remain.
- Existing management records are retained; archive actions never delete candidate event history.

Creative scores are subjective branding assessments, not measured consumer research. Domain availability and acceptable pricing remain mandatory gates, and trademark conflicts remain independent exclusion criteria.

## Database-authoritative registry

The protected Supabase candidate table is the sole source of truth for the naming register. The DPR no longer recreates historical embedded seed candidates when a record has been removed by management.

The 13 December 2026 management reset retains all 32 shortlisted names and decisions. Non-shortlisted compound candidates were replaced with unique, single-word, meaning-led healthcare acronyms beginning with L, V, R, N or S. Each replacement name is 8-10 letters long, has non-zero provisional researcher ratings, and had both exact `.com` and `.in` domains live-verified as available at the recorded check time. The active register contains exactly 500 unique names, and no non-shortlisted candidate remains unless both exact domains are available. Domain availability is time-sensitive and is not guaranteed until registration is completed.

## Release preparation

The release builder replaces only the embedded Brand Discovery CSS and JavaScript inside a controlled DPR file. It does not connect to Supabase:

```powershell
node scripts/prepare-international-healthcare-brand-discovery-release.cjs `
  .\.tmp\international-healthcare-brand-domains-v38.html `
  .\.tmp\international-healthcare-brand-domains-v39.html
```

The outer protected page provides a narrow postMessage bridge for approved Brand Discovery actions. The DPR iframe never receives the protected session token or the Hostinger secret.
