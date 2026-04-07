# Credit Sentinel — Known Issues & Fix Log

---

## ISSUE 1: PDF Upload — "pdfParse is not a function"

**Status:** FIXED (April 7, 2026)
**Severity:** Critical — all PDF uploads failed

### Root Cause
`pdf-parse` was silently upgraded from v1.x (function export) to v2.x (class-based export). All code calling `pdfParse(buffer)` was calling a class, not a function.

### Failed Attempts
1. `(await import("pdf-parse")).default` — `.default` was still not callable
2. `createRequire(import.meta.url)("pdf-parse")` — returned the class, not a function
3. `typeof pdfMod.default === "function" ? pdfMod.default : pdfMod` — both branches were non-callable

### Fix Applied
Dropped `pdf-parse` entirely. Uses `pdfjs-dist` directly via chained `createRequire` + `pathToFileURL` (see `BUILD_DEBUGGING.md` section 1 for the full pattern).

**File:** `artifacts/api-server/src/routes/credit-report.ts`

### Verification
Real TransUnion 2.2MB PDF: 98,806 characters extracted, 16 accounts created.

---

## ISSUE 2: Upload Appears to Fail on Large PDFs

**Status:** FIXED (April 7, 2026)
**Severity:** High — users see "Upload Failed" but data was actually saved

### Root Cause
Replit's dev proxy has a connection timeout shorter than the time needed for PDF extraction + OpenAI analysis on large files (~79 seconds for 2.2MB). The browser received a network error and showed "Upload Failed" — but the server completed the analysis and saved all accounts.

### Fix Applied
Added `AbortController` with a 5-minute timeout to the upload `fetch()` call in the frontend. On timeout, the error message explicitly tells the user to check the Accounts page since records may have been saved successfully.

**File:** `artifacts/credit-analysis/src/pages/upload.tsx`

### Remaining Consideration
The correct production fix is an async upload flow: POST returns `{ jobId }` immediately, frontend polls `GET /api/credit-report/status/:jobId` every 3 seconds. Not yet implemented.

---

## ISSUE 3: DOCX Generation — ShadingType.SOLID and WidthType.PERCENTAGE

**Status:** FIXED (April 7, 2026)
**Severity:** Critical — document generation crashed or produced corrupt files

### Root Cause
The `docx` npm package silently fails or crashes on:
- `ShadingType.SOLID` — causes a runtime error in the DOCX renderer
- `WidthType.PERCENTAGE` — produces a corrupt DOCX file that Word/LibreOffice cannot open

### Fix Applied
- Replaced all `ShadingType.SOLID` with `ShadingType.CLEAR` + explicit `fill` color
- Replaced all `WidthType.PERCENTAGE` with `WidthType.DXA` + explicit twip measurements
- All documents use explicit US Letter page size: `{ width: 12240, height: 15840 }`

**File:** `artifacts/api-server/src/routes/documents.ts`

---

## ISSUE 4: mammoth Import — DOCX Extraction Fails

**Status:** FIXED (April 7, 2026)
**Severity:** Medium — DOCX uploads failed

### Root Cause
`mammoth` is a CJS module. `import("mammoth")` in an ESM context wraps it as `{ default: module.exports }`, making `.extractRawText` unavailable at the top level.

### Fix Applied
```typescript
const mammoth = createRequire(import.meta.url)("mammoth");
const { value: text } = await mammoth.extractRawText({ buffer });
```

`createRequire` returns `module.exports` directly, bypassing ESM wrapping.

---

## ISSUE 5: CORS Error Logged as "Unhandled Server Error"

**Status:** Known / Low Priority
**Severity:** Low — security is not compromised, just a misleading log entry

### Description
When an unlisted origin hits the API, the CORS middleware throws `Error: Not allowed by CORS`. This propagates to the global error handler and logs as "Unhandled server error". The request is still blocked; no data is leaked.

### Proper Fix (not yet applied)
```typescript
origin: (origin, callback) => {
  if (!origin || ALLOWED_ORIGINS.has(origin)) return callback(null, true);
  const err = new Error("Forbidden") as any;
  err.status = 403;
  callback(err); // Return 403 directly, not via error handler
}
```

---

## ISSUE 6: UI Showed "up to 50 MB" — Server Limit is 20 MB

**Status:** FIXED (April 7, 2026)
**Severity:** Low — incorrect UI copy

Upload page now correctly shows "up to 20 MB".

---

## ISSUE 7: Admin Pricing Tiers Out of Sync

**Status:** Known / Not yet fixed
**Severity:** Medium — admin can create subscriptions at wrong price points

The admin subscription creation panel may reference old prices ($149 PRO, $499 ENTERPRISE). The canonical pricing is:

| Plan | Correct Price |
|---|---|
| Free | $0 |
| Pro | $49.99/mo |
| Enterprise | Custom |

**Fix needed:** Update the admin subscriptions form and any hardcoded plan prices in `artifacts/api-server/src/routes/admin.ts` to match canonical values.

---

## PENDING: Async Upload Processing

**Status:** Not implemented
**Severity:** Medium

For production, the upload + AI analysis flow should be async:
1. `POST /api/credit-report/upload` returns `{ jobId: "xxx" }` immediately (< 1s)
2. Background worker processes PDF + OpenAI analysis
3. Frontend polls `GET /api/credit-report/status/:jobId` every 3 seconds
4. When status is `"complete"`, frontend navigates to accounts

This eliminates the proxy timeout issue entirely.

---

## PENDING: OpenAI Key Validation at Startup

**Status:** Not implemented
**Severity:** Low — currently fails silently if key is missing

If `OPENAI_API_KEY` is missing or invalid, the upload endpoint succeeds but AI analysis fails with no meaningful user error. Add a startup check:

```typescript
if (!process.env.OPENAI_API_KEY) {
  console.error("FATAL: OPENAI_API_KEY is not set");
  process.exit(1);
}
```

---

## PENDING: Upload Route Rate Limiting

**Status:** Not implemented
**Severity:** Medium — potential AI cost abuse vector

The upload route processes every request through OpenAI with no per-user rate limiting. A malicious actor could exhaust the OpenAI quota by sending repeated large uploads.

Add a rate limit specifically on `POST /api/credit-report/upload`: suggest 5 uploads per hour per IP.
