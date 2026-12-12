# International Healthcare DPR — Brand Discovery integration

## Current inspected baseline

- Supabase project: `VARADA EMS 2.0` (`ftejxcycoiagbslnzaab`)
- Source table: `public.international_healthcare_dpr_documents`
- Document slug: `international-healthcare-strategy`
- Inspected version: `30`
- Inspected document length: `620,382` characters
- Last remote update observed: `2026-12-09 11:37:21.39634+00`
- Remote inspection was read-only. No document, schema, policy or user-state row was changed.

## Local preview implementation

The protected shell remains the entry point. On `localhost`, `127.0.0.1` or `::1` only, the preview loader extends the fetched `document_html` before it is passed to the existing `prepareProtectedDocument()` function.

The integration:

1. Creates the workspace through the existing `masterPage()` factory.
2. Adds `brand-discovery` to `pageTitles`.
3. Inserts it in `pageOrder` after `launch-requirements` and before `launch-evidence-pack`.
4. Inserts it in `08 · Project control` in the same position.
5. Leaves the existing iframe `sandbox="allow-scripts allow-modals"`, CSP, authentication, watermark, print/download controls and access checks unchanged.
6. Stores preview decisions in browser-local storage through a dedicated `vn-brand-preview-state` message. It does not use the live `vnHealthcareExecution` save channel.
7. Detects an already-integrated permanent document and skips local reinjection, preventing duplicate workspaces after publication.

Local files:

- `international-healthcare-strategy.html`
- `assets/international-healthcare-brand-discovery-preview-loader.js`
- `assets/international-healthcare-brand-discovery-preview.css`
- `assets/international-healthcare-brand-discovery-preview.js`

## Permanent integration and candidate review interaction

The release builder is intentionally separate from the local preview:

```powershell
node scripts/prepare-international-healthcare-brand-discovery-release.cjs `
  .\artifacts\current-international-healthcare-dpr.html `
  .\artifacts\international-healthcare-dpr-brand-discovery-release.html
```

The builder refuses to run if required navigation markers are missing, duplicated, or already integrated. It creates a new release file and never connects to Supabase.

For the permanent release, the builder changes the storage adapter from browser-local preview state to `executionState.brandDiscovery` inside the existing `vnHealthcareExecution` persistence channel. This preserves the current per-user protected state model and requires no schema migration.

The master register stays compact. Selecting a candidate name opens an accessible, responsive candidate-detail modal containing the complete research record, weighted researcher and management scoring, comparison bars, nine identity previews, decision actions, comments and decision history.

## Published release record

- Published through the existing protected DPR administrator upload flow on 12 December 2026.
- Supabase document version: `34`.
- Stored document length: `726,919` characters.
- Permanent marker: present.
- Verified permanent workspace definitions: one page title and one `masterPage()` definition.
- Verified navigation: 86 workspaces total and 14 workspaces under Project control.
- Verified tracked candidates: 210 total. The first expansion added 100 candidates and the second expansion added exactly 101 additional candidates, while retaining the original nine records and their decision history.
- Current requested-initial distribution: 41 L names, 40 V names, 41 R names, 41 N names and 41 S names, plus six original candidates beginning with other letters.
- Every expanded candidate includes pronunciation, meaning or brand story, an acronym expansion where applicable, tagline, and individual `.com` and `.in` verification fields.
- Verified exact-domain register: all 200 domain variants for the 100-name expansion were checked through Namecheap on 12 December 2026. Four expanded candidates had both exact extensions available: Livarena, Lexavie, Vayentra and Saanvia. In total, 55 expanded `.in` domains and four expanded `.com` domains were reported available. Combined with the original nine verified names, the register contains 13 dual-domain-available candidates.
- The second 101-name expansion checked 202 additional domain variants through Namecheap on 12 December 2026. Of this round, 58 candidates had both exact extensions available and 96 had an available exact `.in` domain. The complete register now contains 71 candidates with both exact extensions recorded as available.
- Recorded available-domain prices were USD 12.08 for `.com` and USD 9.98 for `.in`; availability and pricing remain time-sensitive until registration.
- No domain was purchased or reserved, and trademark fields remain pending formal research.
- Verified candidate modal: 41 record fields, 9 weighted criteria, 9 identity previews and 7 decision actions.
- Verified initial-letter filter for L, V, R, N, S and other names.
- Verified desktop and 390 px mobile layouts without horizontal overflow.
- The localhost preview deliberately uses browser-local preview state. On the protected published DPR, edits continue through `vnHealthcareExecution` and the existing authenticated `save_state` workflow.

## Prepared 290-name dual-domain expansion

- Prepared locally on 12 December 2026 for the next controlled DPR release; the published Supabase document remains version 34 until a separate publication is approved.
- Added exactly 290 new candidate records, balanced as 58 names each under L, V, R, N and S.
- All 580 exact domain variants were checked through Namecheap. Every new candidate had both its exact `.com` and exact `.in` reported available at the recorded check.
- Case-insensitive candidate-name, exact `.com`, and exact `.in` duplicate audits passed with 500 unique values in each field across the full register.
- Prepared register totals: 500 candidates, 361 exact `.com` domains available, 450 exact `.in` domains available, and 361 candidates with both requested extensions available.
- Prepared initial distribution: 99 L names, 98 V names, 99 R names, 99 N names, 99 S names and six names under other initials.
- Seed revision advanced to 5 so existing decisions, comments and management ratings remain in place while the new controlled records are appended.
- No domain was purchased or reserved. Availability and pricing remain time-sensitive, and trademark screening remains an independent exclusion gate.
