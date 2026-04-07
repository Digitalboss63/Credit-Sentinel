# Credit Sentinel — Build Debugging Reference

This document captures every meaningful debugging finding from the build sessions.
Future agents and developers must read this before touching the API server bundle, PDF extraction, or DOCX generation.

---

## 1. pdf-parse v2 Is Not a Function — Use pdfjs-dist Directly

**Symptom:** `TypeError: pdfParse is not a function` on any PDF upload.

**Root cause:** `pdf-parse` v1 exported `module.exports = function(buffer)`. v2 changed to a class: `export { PDFParse }`. There is no way to call v2 as a function. All `import()`, `require()`, and `.default` access patterns fail.

**What was tried and failed:**
```typescript
// FAILS — .default is a class, not a function
const pdfParse = (await import("pdf-parse")).default;
await pdfParse(buffer);

// FAILS — createRequire returns the class
const pdfParse = createRequire(import.meta.url)("pdf-parse");
pdfParse(buffer); // TypeError

// FAILS — both branches are the same class object
const mod = await import("pdf-parse");
const fn = typeof mod.default === "function" ? mod.default : mod;
fn(buffer); // TypeError
```

**The actual fix:** Drop `pdf-parse` entirely. Import `pdfjs-dist` directly using a three-step chained `createRequire` + `pathToFileURL` pattern:

```typescript
import { createRequire } from "module";
import path from "path";
import { pathToFileURL } from "url";

async function getPdfjsGetDocument() {
  // 1. Resolve pdf-parse from the package root (it's a direct dep)
  const pkgReq = createRequire(new URL("../../package.json", import.meta.url).pathname);
  const pdfParseDir = path.dirname(pkgReq.resolve("pdf-parse"));

  // 2. From pdf-parse's own CJS dir, resolve pdfjs-dist (its transitive dep)
  const ppReq = createRequire(path.join(pdfParseDir, "package.json"));
  const pdfjsRoot = path.dirname(ppReq.resolve("pdfjs-dist"));

  // 3. Import via absolute file URL — bypasses ESM bare-specifier resolution from dist/
  const pdfjsUrl = pathToFileURL(
    path.join(pdfjsRoot, "legacy", "build", "pdf.mjs")
  ).href;
  const { getDocument } = await import(pdfjsUrl);
  return getDocument;
}
```

**Why pathToFileURL is required:** The esbuild bundle runs from `dist/index.mjs`. At runtime, `import("pdfjs-dist")` resolves relative to the *bundle file*, not the *package root*, so Node cannot find the module. Using an absolute `file://` URL bypasses the bare-specifier resolution entirely.

**Verified:** 2.2MB TransUnion PDF → 98,806 characters extracted → 16 accounts created.

---

## 2. DOCX Generation — Two Silent Runtime Failures

**Symptom:** Document generation endpoint returns 500 with no useful error message, or the downloaded DOCX is corrupt and unreadable.

### 2a. ShadingType.SOLID crashes at runtime

```typescript
// CRASHES — do not use
shading: { type: ShadingType.SOLID, color: "1F3864" }

// CORRECT
shading: { type: ShadingType.CLEAR, color: "1F3864", fill: "1F3864" }
```

### 2b. WidthType.PERCENTAGE corrupts DOCX

```typescript
// CORRUPTS THE FILE — do not use
width: { size: 100, type: WidthType.PERCENTAGE }

// CORRECT — use DXA (twips). 1 inch = 1440 twips. US Letter content width = 9180 DXA (6.375")
width: { size: 9180, type: WidthType.DXA }
```

### 2c. Always use US Letter explicit page size

```typescript
// Correct US Letter in twips (8.5" × 11")
sections: [{
  properties: {
    page: {
      size: { width: 12240, height: 15840 },
      margin: { top: 1440, bottom: 1440, left: 1800, right: 1800 }
    }
  },
  children: [...]
}]
```

---

## 3. DOCX mammoth Import — CJS Module in ESM Bundle

**Symptom:** `mammoth.extractRawText is not a function` or `mammoth is not a function`.

**Root cause:** `mammoth` uses `module.exports = { extractRawText, ... }`. Dynamic `import("mammoth")` in an ESM context wraps this as `{ default: { extractRawText, ... } }`. You then need `.default`, but this path is fragile.

**Reliable fix:** Use `createRequire` which returns `module.exports` directly:

```typescript
import { createRequire } from "module";
const mammoth = createRequire(import.meta.url)("mammoth");
const { value: text } = await mammoth.extractRawText({ buffer });
```

Do not use `import("mammoth")` for CJS modules with complex exports.

---

## 4. CORS — Never Revert to `origin: true`

**The rule:** The CORS `origin` option must always be an explicit allowlist. Never set it to `true` or `"*"`.

**Correct pattern:**
```typescript
const ALLOWED_ORIGINS = new Set([
  `https://${process.env.REPLIT_DEV_DOMAIN}`,
  `https://${process.env.REPLIT_SLUG}.replit.app`,
  // add any additional deployment domains here
]);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.has(origin)) return callback(null, true);
    callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
}));
```

`origin: true` reflects any origin, which undermines all cookie-based auth security. This was set at some point and reverted — do not revert it again.

---

## 5. Upload Proxy Timeout — 5-Minute AbortController

**Symptom:** Large PDF uploads (2MB+) show "Upload Failed" in the browser, but accounts are successfully created in the database.

**Root cause:** The Replit dev proxy times out connections shorter than the time needed for PDF extraction + OpenAI analysis (~79 seconds for 2.2MB). The browser receives a network error and shows failure, but the server completes the job.

**Fix applied in frontend:**
```typescript
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 5 * 60 * 1000); // 5 minutes
try {
  const res = await fetch("/api/credit-report/upload", {
    method: "POST",
    body: formData,
    signal: controller.signal,
  });
  // ...
} catch (err) {
  if (err.name === "AbortError") {
    // Show: "This is taking longer than expected. Check the Accounts page — 
    // your data may have been saved successfully."
  }
}
```

**The real fix (not yet implemented):** Make the upload endpoint async. Return a `{ jobId }` in <1 second, then poll `GET /api/credit-report/status/:jobId`. This eliminates the proxy timeout entirely.

---

## 6. ESM Bundle — Module Resolution from `dist/`

**Context:** The API server is compiled by esbuild into `dist/index.mjs`. At runtime:
- `import.meta.url` refers to `file:///workspace/artifacts/api-server/dist/index.mjs`
- `node_modules/` is not in `dist/` — it lives at the package root
- Bare module specifiers (e.g. `import("some-package")`) resolve relative to the bundle file, not the package root

**Rules:**
1. Use `createRequire(new URL("../../package.json", import.meta.url).pathname)` to anchor require to the package root
2. Use `pathToFileURL()` for any module you need to `import()` dynamically by filesystem path
3. Never rely on Node's bare-specifier resolution for dynamically imported modules from a compiled bundle

---

## 7. Pricing Tiers — Canonical Values

The correct pricing tiers are:

| Plan | Price |
|---|---|
| Free | $0 |
| Pro | **$49.99/mo** |
| Enterprise | Custom / contact sales |

**The admin backend may reference old tiers ($149 / $499).** These are wrong. If you touch admin subscription creation code, update to the canonical prices above.

---

## 8. Process Steps — AI Step Classification is Frontend Only

The 13-step dispute workflow is stored in the database as plain text. The classification of which executor handles each step (AI vs AI_PREPARE vs HUMAN) is computed at render time in the frontend via `getStepMeta(title: string)` in `accounts/[id].tsx`.

**Do not add an `executor` column to the database.** The classification is intentionally front-end-only so it can be updated without migrations.

If you add new step types or rename steps in `process-steps-engine.ts`, you must update the `getStepMeta` keyword matching function to match the new titles.

---

## 9. Report Page — Print Mode Constraints

The `/accounts/:id/report` page is a print-only page with no sidebar. It:
- Uses a separate route in `App.tsx` outside the `<Layout>` wrapper
- Has a `window.print()` call in a `useEffect` that fires on load
- Has a fixed `<header>` with "Print / Save as PDF" button for browsers that suppress auto-print

Do not add Vite HMR hot-reload behavior to this page — `window.print()` firing on every hot reload is disruptive during development. Gate it: `if (import.meta.env.PROD) window.print()` if needed.

---

## 10. localStorage Key Reference

| Key | Values | Used For |
|---|---|---|
| `cs_dispute_mode` | `"ai"` or `"manual"` | Dispute process strategy mode toggle (per browser) |

---

## 11. Legal / Copy Constraints

These are non-negotiable requirements — do not change them:

| Rule | Value |
|---|---|
| Footer | "Without Prejudice — UCC 1-308" — appears on every document and print report |
| Georgia SOL | 6 years — O.C.G.A. § 9-3-24 |
| Role name | "Credit Recovery Agent" — not "credit repair agent" or "debt specialist" |
| Emojis | Banned from all UI and documents |
| Document font | Arial (not Inter, not Times) |
| Page size | US Letter — always — in all DOCX output |
