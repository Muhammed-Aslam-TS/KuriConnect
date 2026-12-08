# KuriConnect Backend (`backend/`)

Node.js / Express + MongoDB backend for KuriConnect.

## Phase 1 Implemented (Backend Architecture & Authentication)
- Express API skeleton (`src/app.js`, `src/server.js`) with Helmet, CORS allowlist, rate limiting, Zod request validation, NoSQL operator sanitization, and centralized error handling.
- MongoDB/Mongoose connection manager (`src/config/db.js`).
- RBAC Authentication for `SUPER_ADMIN` and `CHITTY_HOST` (no member mobile login):
  - `POST /api/v1/auth/register-host`
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/refresh` (rotating refresh tokens with reuse-detection family revocation)
  - `POST /api/v1/auth/logout`
  - `GET /api/v1/auth/me` & `PATCH /api/v1/auth/me/preferences`
  - `POST /api/v1/auth/change-password`
  - `GET /api/v1/auth/admin/hosts` & `PATCH /api/v1/auth/admin/hosts/:hostId/status` (`SUPER_ADMIN` only)
  - `GET /api/v1/health`
- Append-only `auth_audit_logs` collection (`src/models/AuthAuditLog.js`).
- Super Admin bootstrap script: `npm run seed:admin`.

## Phase 2 Implemented (MongoDB Database Design)
- Mongoose models & partial unique indexes (`src/models/index.js`):
  - `JurisdictionRule`, `SchemeTemplate`, `Scheme` (enforces `COMPLIANCE_GATE_BLOCKED` invariant on `liveOperationsEnabled`), `ComplianceCheck`
  - `Member` (unique `(schemeId, memberNumber)`), `Installment`, `Auction`
  - `DrawSession` (anti-respin partial unique index on `(schemeId, cycleNumber)` for `INITIALIZED`/`FINALIZED` + hard immutability guards + controlled Super Admin cancellation transition)
  - `DrawAuditLog` (append-only hash-chained audit trail), `DrawCancellationRequest`
- `Decimal128` currency precision helpers (`src/utils/decimal.js`).
- Reference data & index seed script: `npm run seed:db`.

## Phase 5 Implemented (Lucky Draw Backend APIs)
- Server-side CSPRNG Lucky Draw engine (`src/services/luckyDrawService.js`, `src/controllers/luckyDrawController.js`):
  - Dynamic per-scheme eligibility evaluator (`GET /api/v1/host/schemes/:schemeId/lucky-draw/eligible-members`).
  - Atomic CSPRNG winner selection (`crypto.randomInt`) with idempotency & anti-respin cycle lock (`POST /api/v1/host/schemes/:schemeId/lucky-draw/execute`).
  - Cryptographic integrity & hash-chained audit log verification (`GET /api/v1/lucky-draw/verify/:drawSessionId`).
  - Draw history (`GET /api/v1/host/schemes/:schemeId/lucky-draw/history`), detail (`GET /api/v1/host/lucky-draw/:drawSessionId`), cancellation requests (`POST /api/v1/host/lucky-draw/:drawSessionId/cancellation-request`), and Super Admin resolution (`POST /api/v1/admin/cancellations/:requestId/resolve`).

## Quick Start
```bash
cp .env.example .env
npm install
npm run seed:admin
npm run seed:db
npm run dev
```

## Run Tests
```bash
npm test
```
