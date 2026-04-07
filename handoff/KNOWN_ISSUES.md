# Credit Sentinel — Known Issues & Fix Log

---

## ISSUE 1: PDF Upload — "pdfParse is not a function"

**Status:** FIXED (April 7, 2026)  
**Severity:** Critical — all PDF uploads failed

### Root Cause
`pdf-parse` was silently upgraded from v1.x (simple function export: `module.exports = parseFunction`) to v2.x (class-based: `export { PDFParse }`). All code that called `pdfParse(buffer)` was calling an object, not a function.

### Failed Fix Attempts
1. `(await import("pdf-parse")).default` — `.default` was still not a function
2. `createRequire(import.meta.url)("pdf-parse")` — `createRequire` from `dist/` resolved the module but the export was still the class, not a function
3. `typeof pdfMod.default === "function" ? pdfMod.default : pdfMod` — both branches were non-callable

### Actual Fix Applied
Dropped `pdf-parse` entirely. Uses `pdfjs-dist` directly (the underlying library pdf-parse v2 depends on).

Because the esbuild bundle runs from `dist/` which has no `node_modules`:
- Use `createRequire` from the **api-server package root** to resolve `pdf-parse` (a direct dep)
- Use `createRequire` from **pdf-parse's CJS directory** to resolve `pdfjs-dist` (pdf-parse's dep)
- Import pdfjs-dist by **absolute `pathToFileURL`** — bypasses Node ESM bare-specifier resolution
- Extract text by iterating pages with `getTextContent()`

**File:** `artifacts/api-server/src/routes/credit-report.ts` — functions `getPdfjsGetDocument()` and `extractPdfText()`

### Verification
Real TransUnion 2.2MB PDF: 98,806 characters extracted, 16 accounts created.

---

## ISSUE 2: Upload Appears to Fail on Large PDFs

**Status:** FIXED (April 7, 2026)  
**Severity:** High — users see "Upload Failed" but data was actually saved

### Root Cause
The Replit dev proxy has a connection timeout shorter than the AI analysis time for large PDFs. A real 2.2MB TransUnion report takes ~79 seconds to process (PDF extraction + OpenAI call). The proxy cuts the connection, the browser gets a network error, and shows "Upload Failed" — but the server completes the analysis and saves all accounts to the database.

### Fix Applied
Added `AbortController` with 5-minute timeout to the upload `fetch()` call. On timeout, the error message explicitly tells the user to check the Accounts page, since records may have been created successfully.

**File:** `artifacts/credit-analysis/src/pages/upload.tsx`

### Remaining Consideration
For production, consider making the upload endpoint async (return a job ID immediately, poll for results) so the response is returned in under 5 seconds. This is the proper fix for long-running AI jobs.

---

## ISSUE 3: CORS Error Logged as "Unhandled Server Error"

**Status:** Known / Low Priority  
**Severity:** Low — security is not compromised, just a misleading log entry

### Description
When `evil.com` or any unlisted origin tries to access the API, the CORS middleware throws `Error: Not allowed by CORS`. This propagates to the global error handler and logs as "Unhandled server error". The correct response (`500 {"error":"An internal server error occurred."}`) is returned — blocked requests never get data.

### Proper Fix
Catch the CORS error specifically and return 403 instead of passing it to the global error handler:
```typescript
origin: (origin, callback) => {
  if (!origin || ALLOWED_ORIGINS.has(origin)) return callback(null, true);
  // Don't throw — return a proper 403
  const err = new Error("Forbidden") as any;
  err.status = 403;
  callback(err);
}
```

---

## ISSUE 4: UI Shows "up to 50 MB" but Server Limit is 20 MB

**Status:** FIXED (April 7, 2026)  
**Severity:** Low — incorrect UI copy

Upload page now correctly shows "up to 20 MB".

---

## ISSUE 5: mammoth Import (DOCX extraction)

**Status:** FIXED (April 7, 2026)  
**Severity:** Medium — DOCX uploads failed

`mammoth` is a CJS module. Dynamic `import()` in ESM context doesn't return `module.exports` as a callable. Fixed by using `createRequire(import.meta.url)("mammoth")` which returns `module.exports` directly.

---

## PENDING: Async Upload Processing

**Status:** Not implemented  
**Severity:** Medium

For production use, the upload + AI analysis flow should be async:
1. POST /api/credit-report/upload returns `{ jobId: "xxx" }` immediately (< 1s)
2. Background worker processes the PDF + AI analysis
3. Frontend polls GET /api/credit-report/status/:jobId every 3 seconds
4. When complete, frontend fetches results and navigates to accounts

This would eliminate the proxy timeout issue entirely and provide a better UX.
