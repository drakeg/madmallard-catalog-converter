# Commercial hypothesis
Buyer: independent RV parts shops or small retailers manually retyping supplier PDF price lists. Offer hypothesis: $299 once for one consistent text PDF, up to 20 pages/500 products, reviewed CSV, exceptions and one correction. No demand/revenue is verified. Exclude scans, arbitrary layouts, ERP writes and ongoing hosting. Competitors include supplier-provided CSVs and manual spreadsheets. Qualify whether a free supplier export already solves the problem. Seek two confirmed pains and one written pilot acceptance before broadening scope. GitHub Pages hosts only the public testing prototype; any commercial service needs appropriate hosting terms. No outreach has been sent.

## Sprint 2 — Pilot readiness and measurements

The automated synthetic baseline is runnable with `npm run benchmark`. It tests five **fictional** formats (CSV, PDF columns, split PDF fragments, repeated header exclusion, wrapped descriptions), checking exact fields and exact rows against known answers. CI fails if any scenario regresses. This is **not** measured accuracy on supplier catalogs, and the benchmark does not measure elapsed human correction time.

For an authorized pilot with a real supplier document:
1. Obtain explicit permission to process a sample; do not commit customer files or use real records in public CI.
2. Before processing, establish an independently checked reference sheet containing expected SKU, description, price and unit for each product. Keep it local.
3. Time the task from first file selection through reviewed CSV export. Record number of actual supplier products, extraction errors, rows requiring manual correction, and review duration. Do not claim accuracy from checkbox verification alone.
4. Compute field accuracy as correct extracted fields / total reference fields, and exact-row rate as records whose four fields all match / total reference records. Track missing or extra rows separately. Include skipped headers and products dropped in extraction.
5. Record whether correction CSV round-trip and supplier profiles reduced effort, compared to the same file processed manually under comparable conditions. Record observations and limitations; never invent pilot results.
6. Confirm customer acceptance and willingness to pay independently; synthetic benchmarks cannot establish demand.

Pilot measurement worksheet (copy locally; do not commit filled customer data):

| Sample identifier | Source format | Reference product count | Extracted product count | Correct fields / reference fields | Exact rows / reference rows | Manual corrections | Review minutes | Customer acceptance |
|---|---|---:|---:|---|---|---:|---:|---|
| (blank) | (blank) | | | | | | | |

**No customer benchmark measurements or commercial validation have been completed by this work.**
