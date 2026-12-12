# Backlog
| Priority | Task | Acceptance |
|---|---|---|
| P0 | White-label branding baseline | GUI name, accent, raster logo, tab/favicon and download filenames; preserve notices; browser-local opt-in (implemented) |
| P1 | Deployment-level branding | Configure defaults per installation and audit customer-facing exports, no tenant server yet |
| P0 | Pages artifact readiness | Wait for one indexed Pages artifact; report duplicate artifacts instead of unreliable deploy (implemented) |
| P0 | Verify first hosted prototype | CSV/PDF selection and export work on Pages subpath |
| P0 | Browser regression tests | review gate, edited verification reset, PDF and CSV |
| P0 | PDF text-run reconstruction | Join adjacent measurable runs without silently joining separate columns; cover with synthetic tests |
| P1 | PDF header option | User-controlled first-line exclusion on each PDF page; never silently drop source rows |
| P1 | Saved supplier mapping profiles | Explicit opt-in browser-local save/load/delete, no product data, verification reset (implemented) |
| P1 | Layout templates | Opt-in X-coordinate boundaries and reusable supplier profiles (implemented); adjacent description-only line handling added (opt-in); complex page-spanning/wrapped tables remain unsupported |
| P0 | Guided demo and export help | Explain sample, verification, CSV output and manual inventory import |
| P0 | Exceptions CSV round-trip | User edits exceptions offline, previews and safely applies corrections without automatic verification |
| P1 | Per-page preview | PDF.js canvas source and row-linked page navigation; no uploads (implemented in Sprint 1) |
| P0 | Synthetic extraction regression benchmark | Deterministic fictional fixtures, field and row accuracy metrics, enforced in CI (implemented) |
| P1 | Authorized pilot measurement protocol | Document ground truth, timings, correction counts, exclusions without inventing customer evidence (implemented) |
| P2 | Optional pdfplumber backend | Separate deployment, explicit uploads and retention; never required by static prototype |
No outreach, customer data collection or paid integrations are authorized by this backlog.
