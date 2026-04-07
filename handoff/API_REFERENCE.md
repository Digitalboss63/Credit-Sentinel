# Credit Sentinel — API Reference

Base URL: `https://<your-replit-domain>/api`

All endpoints return JSON. Auth-required endpoints need the `cs_admin_token` httpOnly cookie (obtained via POST /api/admin/login).

---

## Health

### GET /api/healthz
Returns `{ status: "ok" }`. No auth required.

---

## Credit Report

### POST /api/credit-report/upload
Upload a PDF, DOCX, or TXT credit report file for AI analysis.

**Content-Type:** `multipart/form-data`

| Field | Type | Required | Description |
|---|---|---|---|
| `file` | File | Yes | PDF, DOCX, or TXT, max 20MB |
| `clientName` | string | No | Client name for logging |
| `state` | string | No | State abbreviation (e.g. "GA") for SOL calculations |

**Response 200:**
```json
{
  "clientName": "John Doe",
  "state": "Georgia",
  "accountsFound": 16,
  "accountsCreated": 16,
  "summary": "...",
  "accounts": [...]
}
```

**Note:** Large PDFs (2MB+) can take 60-120 seconds. Client should use a 5-minute timeout.

### POST /api/credit-report/analyze
Submit credit report as plain text for AI analysis.

**Content-Type:** `application/json`, max 1MB body

```json
{
  "reportText": "...",
  "clientName": "John Doe",
  "state": "GA"
}
```

**Response 200:** Same shape as upload endpoint.

---

## Accounts

### GET /api/accounts
Returns all accounts.

### GET /api/accounts/summary
Returns counts and totals for the dashboard.

### POST /api/accounts
Create a new account manually.

### GET /api/accounts/:id
Get a single account with its violations and process steps.

### PATCH /api/accounts/:id
Update an account.

### DELETE /api/accounts/:id
Delete an account and all associated data.

---

## Documents

### GET /api/documents
List all generated documents.

### POST /api/documents/generate
Generate a legal document for an account.

```json
{
  "accountId": 1,
  "documentType": "FDCPA Validation Demand"
}
```

### GET /api/documents/:id/download
Download a generated document as DOCX.

---

## Admin (Auth Required)

All admin routes require the `cs_admin_token` cookie from a valid login.

### POST /api/admin/login
**Rate limited:** 5 attempts per 15 minutes per IP

```json
{ "password": "..." }
```

Response: `{ "ok": true }` + sets httpOnly cookie (path: `/api/admin`, 8h expiry)

### POST /api/admin/logout
Clears the auth cookie.

### GET /api/admin/me
Returns `{ "role": "admin", "authenticated": true }` if session is valid.

### GET /api/admin/stats
Dashboard statistics.

```json
{
  "accounts": 16,
  "documents": 4,
  "totalSubscriptions": 3,
  "activeSubscriptions": 2,
  "mrr": 298,
  "recentActivity": [...]
}
```

### GET /api/admin/subscriptions
List all subscriptions.

### POST /api/admin/subscriptions
Create subscription. Plans: `FREE`, `PRO` ($149), `ENTERPRISE` ($499).

### PATCH /api/admin/subscriptions/:id
Update subscription.

### DELETE /api/admin/subscriptions/:id
Delete subscription.

### GET /api/admin/activity?limit=50
Audit log. Max 200 records per call.

---

## Security Notes

- CORS: Only Replit deployment domains are allowed
- Rate limiting: 300 req/5min global, 5 login attempts/15min on /admin/login
- Body limit: 1MB JSON, 20MB multipart
- Admin cookie: httpOnly, secure, sameSite=strict, path=/api/admin
- All error responses use generic messages — no stack traces exposed
