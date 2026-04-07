# Credit Sentinel — API Reference

**Base URL:** `https://<your-replit-domain>/api`

All endpoints return JSON. Admin-auth endpoints require the `cs_admin_token` httpOnly cookie obtained via `POST /api/admin/login`.

---

## Health

### GET /api/healthz
Returns `{ status: "ok" }`. No auth required.

---

## Credit Report

### POST /api/credit-report/upload
Upload a PDF, DOCX, or TXT credit report for AI analysis.

**Content-Type:** `multipart/form-data`

| Field | Type | Required | Notes |
|---|---|---|---|
| `file` | File | Yes | PDF, DOCX, or TXT — max 20MB |
| `clientName` | string | No | Client name for logging |
| `state` | string | No | State abbreviation (e.g. `"GA"`) for SOL calculations |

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

**Important:** Large PDFs (2MB+) take 60–120 seconds. The frontend must use a 5-minute `AbortController` timeout. On timeout, the server may still complete the job — advise the user to check the Accounts page.

---

### POST /api/credit-report/analyze
Submit credit report as plain text for AI analysis.

**Content-Type:** `application/json` — max 1MB body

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
Returns all accounts as an array.

### GET /api/accounts/summary
Returns dashboard counts.

```json
{
  "totalAccounts": 16,
  "immediateAccounts": 3,
  "totalBalance": 45000,
  "documentsGenerated": 4
}
```

### POST /api/accounts
Create an account manually.

### GET /api/accounts/:id
Get one account with its violations and process steps.

### PATCH /api/accounts/:id
Update an account.

### DELETE /api/accounts/:id
Delete an account and all associated violations, process steps, and documents.

---

## Process Steps

### GET /api/accounts/:id/process-steps
Returns all 13 dispute steps for an account in order.

```json
[
  {
    "id": 1,
    "accountId": 1,
    "stepNumber": 1,
    "phaseName": "Intelligence & Forensic Analysis",
    "title": "Pull Complete Credit Reports — All Three Bureaus",
    "description": "...",
    "legalAuthority": "FCRA § 1681j",
    "completedAt": null
  }
]
```

### POST /api/accounts/:id/process-steps/:stepId/complete
Mark a step as complete. Sets `completedAt` to the current timestamp.

**Response 200:** `{ "ok": true }`

---

## Questionnaire

### GET /api/questionnaire/:id
Returns questionnaire answers for an account.

### POST /api/questionnaire/:id
Save questionnaire answers.

```json
{
  "answers": {
    "hasWrittenAgreement": true,
    "lastPaymentDate": "2023-01-15",
    "arbitrationClause": false
  }
}
```

---

## Documents

### GET /api/documents
List all generated documents.

```json
[
  {
    "id": 1,
    "accountId": 1,
    "documentType": "FDCPA Validation Demand",
    "createdAt": "2026-04-07T12:00:00Z"
  }
]
```

### POST /api/documents/generate
Generate a legal document for an account.

```json
{
  "accountId": 1,
  "documentType": "FDCPA Validation Demand"
}
```

**Supported `documentType` values:**
- `FDCPA Validation Demand`
- `FCRA Bureau Dispute`
- `TILA Rescission Notice`
- `Arbitration Demand`
- `CFPB Complaint`
- `Notice of Dispute`
- `Qualified Written Request`
- `Private Promissory Note`
- `Notice of Dishonor`

**Response 200:** `{ "documentId": 1 }`

### GET /api/documents/:id/download
Download a generated document as a `.docx` file.

---

## Admin (Auth Required)

All admin routes require the `cs_admin_token` cookie from a valid login.

### POST /api/admin/login
**Rate limited:** 5 attempts per 15 minutes per IP.

```json
{ "password": "..." }
```

**Response:** `{ "ok": true }` + sets httpOnly cookie (`path: /api/admin`, 8h expiry)

### POST /api/admin/logout
Clears the auth cookie. Returns `{ "ok": true }`.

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
  "mrr": 149.97,
  "recentActivity": [...]
}
```

### GET /api/admin/subscriptions
List all subscriptions.

### POST /api/admin/subscriptions
Create a subscription.

```json
{
  "clientName": "Jane Smith",
  "email": "jane@example.com",
  "plan": "PRO",
  "status": "active"
}
```

**Canonical plan prices (sync these if creating subscription logic):**

| Plan | Price |
|---|---|
| `FREE` | $0 |
| `PRO` | $49.99/mo |
| `ENTERPRISE` | Custom |

### PATCH /api/admin/subscriptions/:id
Update a subscription.

### DELETE /api/admin/subscriptions/:id
Delete a subscription.

### GET /api/admin/activity?limit=50
Audit log. Max 200 records per call.

```json
[
  {
    "id": 1,
    "action": "admin_login",
    "ipAddress": "1.2.3.4",
    "createdAt": "2026-04-07T12:00:00Z"
  }
]
```

---

## Security Notes

- **CORS:** Only Replit deployment domains allowed — never `origin: true`
- **Rate limiting:** 300 req/5min global; 5 login attempts/15min on `/admin/login`
- **Body limits:** 1MB JSON, 20MB multipart
- **Admin cookie:** httpOnly, secure, sameSite=strict, path=/api/admin, 8h expiry
- **Error responses:** All use generic messages — no stack traces ever exposed
- **Secrets:** `SESSION_SECRET` and `ADMIN_PASSWORD` are required at startup — server will not start without them
