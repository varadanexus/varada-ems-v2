# International Healthcare DPR - Brand Discovery integration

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
4. Inserts it in `08 � Project control` in the same position.
5. Leaves the existing iframe `sandbox="allow-scripts allow-modals"`, CSP, authentication, watermark, print/download controls and access checks unchanged.
6. Stores preview decisions in browser-local storage through a dedicated `vn-brand-preview-state` message. It does not use the live `vnHealthcareExecution` save channel.

Local files:

- `international-healthcare-strategy.html`
- `assets/international-healthcare-brand-discovery-preview-loader.js`
- `assets/international-healthcare-brand-discovery-preview.css`
- `assets/international-healthcare-brand-discovery-preview.js`

## Permanent integration prepared for approval

The release builder is intentionally separate from the local preview:

```powershell
node scripts/prepare-international-healthcare-brand-discovery-release.cjs `
  .\artifacts\current-international-healthcare-dpr.html `
  .\artifacts\international-healthcare-dpr-brand-discovery-release.html
```

The builder refuses to run if required navigation markers are missing, duplicated, or already integrated. It creates a new release file and never connects to Supabase.

For the permanent release only, the builder changes the storage adapter from browser-local preview state to `executionState.brandDiscovery` inside the existing `vnHealthcareExecution` persistence channel. This preserves the current per-user protected state model and requires no schema migration.

## Approval sequence

1. Export or obtain the then-current remote `document_html` again; do not reuse version 30 if a newer version exists.
2. Save the unmodified export as a release backup.
3. Run the release builder against that exact export.
4. Repeat syntax, navigation, mobile, presentation, persistence and sandbox regression tests.
5. Review the generated HTML diff and candidate-state payload.
6. Only after explicit approval, publish through the existing DPR administrator upload flow so its normal versioning and audit controls remain authoritative.
7. Confirm the new remote version, reopen as administrator and contributor, and verify save/reload behavior.

No GitHub push, git commit, Supabase write, deployment or production publication is part of the local implementation.

