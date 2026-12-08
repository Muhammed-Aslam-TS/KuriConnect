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

## Quick Start
```bash
cp .env.example .env
npm install
npm run seed:admin
npm run dev
```

## Run Tests
```bash
npm test
```
