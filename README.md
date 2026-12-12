# Mad Mallard Catalog Converter

[![JavaScript](https://img.shields.io/badge/JavaScript-browser-F7DF1E?logo=javascript)](src/app.js) [![Vite](https://img.shields.io/badge/Vite-build-646CFF?logo=vite)](package.json) [![PDF.js](https://img.shields.io/badge/PDF.js-local_extraction-red)](THIRD_PARTY.md) [![Docker](https://img.shields.io/badge/Docker-configured-2496ED?logo=docker)](Dockerfile) [![Vercel](https://img.shields.io/badge/Vercel-configured-black?logo=vercel)](vercel.json)

[![CI](https://github.com/drakeg/madmallard-catalog-converter/actions/workflows/ci.yml/badge.svg)](https://github.com/drakeg/madmallard-catalog-converter/actions/workflows/ci.yml) [![Pages](https://github.com/drakeg/madmallard-catalog-converter/actions/workflows/pages.yml/badge.svg)](https://github.com/drakeg/madmallard-catalog-converter/actions/workflows/pages.yml) [![License](https://img.shields.io/github/license/drakeg/madmallard-catalog-converter)](LICENSE)

[![Issues](https://img.shields.io/github/issues/drakeg/madmallard-catalog-converter)](https://github.com/drakeg/madmallard-catalog-converter/issues) [![PRs](https://img.shields.io/github/issues-pr/drakeg/madmallard-catalog-converter)](https://github.com/drakeg/madmallard-catalog-converter/pulls) [![Contributions](https://img.shields.io/badge/Contributions-welcome-green)](CONTRIBUTING.md)

Test site: https://drakeg.github.io/madmallard-catalog-converter/

Independent browser-local supplier PDF/CSV review prototype. Select a text PDF or CSV, map extracted columns, edit and verify rows, then download reviewed or exception CSV files. No file content is uploaded or persisted. Reload clears the workspace. No Python backend is included: PDF.js enables static GitHub Pages hosting.

## Guided demo and CSV handoff

1. Open the [test site](https://drakeg.github.io/madmallard-catalog-converter/) and select **Try sample data (opens here)**. Two fictional products appear directly in the review table; no sample file download or second upload is required.
2. For your own PDF or CSV, select the file, map columns to SKU, description, price and unit, and apply the mapping. Remove headers and non-product rows.
3. For PDFs, use the in-browser **Source PDF** panel and each row's **View page** button to compare extracted values with their source page. Confirm every SKU and supplier price, correct errors, and check **Verified?** for confirmed products. The preview remains local to your browser and clears when the workspace is reset. Edits reset verification.
4. **Download reviewed CSV** creates `reviewed-catalog.csv` with only verified, valid products. Open it with Excel, LibreOffice Calc or Google Sheets. Match the columns to your target inventory import template, then import manually.
5. **Download exceptions CSV** creates `needs-review.csv` with unverified or invalid rows, including review status, warnings, source, `workspace_id` and `row_id`. Edit SKU, description, price or unit in a spreadsheet, save as CSV, and **Upload corrected needs-review.csv** to the same open browser workspace. Preview the differences, then click **Apply corrections**. Corrected rows remain unverified until reviewed against the source. Do not change identity columns or close/reload the workspace before importing. Mismatched/duplicate IDs reject the entire file; no partial update occurs. This exceptions CSV is not an inventory import file.

**Important:** The reviewed CSV is final output; the exceptions CSV can be re-uploaded for corrections. This app does not integrate with inventory systems, and synthetic sample data must not be imported into actual inventory.

## Saved supplier mapping profiles

After loading supplier data, enter a profile name under **Reusable supplier mapping profiles**, then choose **Save mapping locally**. This is an explicit opt-in action: only the name, PDF/CSV format, numeric column positions, and PDF-header preference are stored in this browser's local storage. Catalog contents, SKU, prices, review state and source PDF are **not** saved. Select a profile and **Apply saved mapping** for another catalog in the same format. Applying it resets verification. You can **Delete profile** any time. Profiles are limited to 20 and cannot be used when their selected column positions exceed the current file's columns; choose a new mapping instead. Browser data clearing also removes profiles.

## Supplier PDF X-coordinate templates

For supplier PDF catalogs with text fragments in irregular positions, load the PDF and open **PDF column-position template (advanced)**. Check **Use PDF X-coordinate boundaries** or enter the starting X coordinate of each column and select **Apply PDF column positions**. The four numeric boundaries are PDF coordinate units; each text fragment is assigned to the nearest column based on where it begins. Positions must increase from SKU through description, price and unit. All verification resets when a template is applied. Templates are opt-in and may require adjustment for each supplier layout. Save a profile while this mode is selected to remember the four positions for future supplier PDFs. No product data is stored in that profile. Optionally enable **Join description-only continuation lines** when using PDF X-coordinate mode. It joins an adjacent line containing only description text to a preceding product with SKU and numeric price, within the same page. This is a conservative heuristic, not guaranteed layout recognition: section headings or irregular text may still be misclassified, so review every result against the source PDF. Save the setting in a supplier profile if useful. Verify against the source preview before export.

## Synthetic extraction regression benchmark

Run `npm run benchmark` to print deterministic JSON reporting expected and extracted rows, exact row matches, field-level accuracy and mismatches across **fictional** supplier catalog scenarios. This runs in CI and fails if a regression is detected. These numbers are synthetic test coverage only: **they do not measure real-world supplier extraction quality, labor saved or customer demand**. For the real-catalog baseline and review-time measurement instructions, see [PILOT.md](PILOT.md).

## White-label configuration (browser-local prototype)

Open **Branding settings** on the application homepage. Set a business/application name, six-digit accent color, and optional PNG/JPEG/WebP logo (maximum 300 KB), then choose **Save branding**. The name, color and logo are saved **only after clicking Save** in this browser's local storage. They are not uploaded to a server. The header, tab title, favicon and CSV download filenames reflect the saved name; no existing supplier data or verified rows are stored. Reset clears the branding on this browser. A different browser/device or a self-hosted deployment requires configuration separately; this is not multi-tenant account branding.

The customer-facing header no longer embeds the agency name. The expandable **About · Open-source licenses** section remains present, with a link to bundled dependency notices and the application license. Redistributions must retain legally required notices. See [THIRD_PARTY.md](THIRD_PARTY.md). This is the first white-label increment, not a claim of full tenant-level branding, custom domains or branded PDFs.

## Run

```sh
npm ci
npm test
npm run dev -- --port 18880
npm run build
npm run preview -- --host 0.0.0.0 --port 18880
# Optional Docker serving after build:
docker compose up --build -d
```

Central standards adoption is recorded in STANDARDS.md.

GitHub Pages publishes dist/ from main using Actions; relative asset URLs support project subpaths. vercel.json provides an alternative deployment. Pages is only for a noncommercial testing prototype, not paid SaaS or checkout. Files remain local, but hosting providers receive normal page requests. No analytics or external CDNs are used.

## Boundaries

10 MB, 20 PDF pages and 500 rows (plus a header). PDFs are grouped by text baseline; complex tables, merged/multiline cells and scanned images need manual handling or a later backend. Headers are extracted too: keep them unchecked or remove them. Exception CSVs include validation reasons and review status. Remapping resets verification. Each edit invalidates verification. Export of reviewed rows excludes unchecked, duplicate or invalid rows. Price validation accepts nonnegative decimals without symbols; source currency must be verified manually. CSV formula-looking cells are prefixed with an apostrophe. No import into customer inventory is performed.

See SPRINTS.md, BACKLOG.md, PILOT.md, SECURITY.md and THIRD_PARTY.md. Never infer customer demand from the demo.
