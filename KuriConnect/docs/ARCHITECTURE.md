# KuriConnect — System Architecture

> **Superseding Notice:** This architecture document incorporates the **KuriConnect Project Updates** and overrides any prior design, branding, or feature specifications.

## 1. Platform Scope & Three-Folder Architecture

KuriConnect operates strictly across three modules with dedicated documentation:

```text
KuriConnect/
  mobile_app/    # Flutter Chitty Host App (Host-only; includes Lucky Draw Wheel)
  backend/       # Node.js / Express REST API + MongoDB + Draw Security Engine
  super_admin/   # React Super Admin Web Panel
  docs/          # Authoritative Architecture, Design System, DB & Security Specs
```

### Explicitly Excluded
- **No Member Mobile Application:** Members do not have a separate mobile app. All member onboarding, installment tracking, eligibility checks, auctions, and Lucky Draw operations are performed by the **Chitty Host** via `mobile_app/` and governed by the **Super Admin** via `super_admin/`.

---

## 2. High-Level Component Architecture

```text
+-----------------------------------+       +-----------------------------------+
|      Flutter Chitty Host App      |       |      React Super Admin Panel      |
|           (mobile_app/)           |       |          (super_admin/)           |
|-----------------------------------|       |-----------------------------------|
| - Host Auth & Profile             |       | - Super Admin Auth & MFA/RBAC     |
| - Scheme & Member Management      |       | - Host Approval & Governance      |
| - Installments & Ledger           |       | - Scheme Compliance & Legal Gates |
| - Auction & Draw-Based Operations |       | - Draw Cancellation & Corrections |
| - Lucky Draw Module (Wheel UI)    |       | - Global Audit Logs & Reports     |
+-----------------+-----------------+       +-----------------+-----------------+
                  |                                           |
                  | HTTPS / REST JSON + JWT                   | HTTPS / REST JSON + JWT
                  +---------------------+---------------------+
                                        |
                                        v
+-------------------------------------------------------------------------------+
|                      KuriConnect Backend API (backend/)                       |
|-------------------------------------------------------------------------------|
|  Auth & RBAC Middleware  |  Compliance & Legal Gatekeeper  |  Audit Logger    |
|  Scheme & Rule Engine    |  Lucky Draw CSPRNG Engine       |  Report Export   |
+---------------------------------------+---------------------------------------+
                                        |
                                        v
+-------------------------------------------------------------------------------+
|                            MongoDB Database Cluster                           |
|-------------------------------------------------------------------------------|
|  users | hosts | schemes | members | installments | auctions |                |
|  draw_sessions | draw_audit_logs | cancellation_requests | compliance_checks  |
+-------------------------------------------------------------------------------+
```

---

## 3. Core Architectural Principles

1. **Zero Client-Side Draw Trust:**
   - The Flutter spinning wheel is strictly a **visualization layer**.
   - Winner selection happens exclusively on the backend using `crypto.randomInt` (CSPRNG), inside atomic database transactions with idempotency and session state locks.
2. **Immutable Auditability:**
   - Every draw session records a complete participant snapshot, eligibility proof, cryptographic commitment/verification hash, server timestamp, and immutable finalized winner record.
   - Any post-draw cancellation or correction requires an explicit workflow with reason codes, Super Admin approval, and append-only audit records (original record is never deleted or overwritten silently).
3. **Compliance-Gated Operations:**
   - Live draw and auction operations are blocked unless scheme legal documentation, jurisdiction permissions, host verification, and administrative compliance checks are marked `APPROVED` and `ACTIVE`.
4. **Configurable Scheme Rules:**
   - Schemes support both **auction-based** and **draw-based** (and hybrid where legally permitted) models, with per-scheme configurable commission caps, prize formulas, eligibility criteria, and duplicate-winner rules.
5. **Unified Green & White Fintech Branding:**
   - Blue/navy blue themes are strictly prohibited. All three surfaces (Flutter Host App, React Super Admin Panel, and generated PDF/CSV Draw Reports) adhere to the **KuriConnect Green + White Design System**.

---

## 4. Security & Authentication Architecture

- **Authentication:** Short-lived JWT access tokens + rotating refresh tokens (hashed in MongoDB), password hashing with `argon2id` or `bcrypt` (cost >= 12).
- **Role-Based Access Control (RBAC):**
  - `SUPER_ADMIN`: Full platform governance, host activation, compliance verification, draw cancellation/correction approvals, global audit log access.
  - `CHITTY_HOST`: Scoped strictly to owned/assigned schemes; cannot approve own compliance gates, cannot alter finalized draw results, cannot re-spin a finalized or active draw session.
- **Transport & API Security:**
  - Strict input validation (Zod / Joi), rate limiting on auth and draw endpoints, Helmet security headers, CORS allowlisting, MongoDB query sanitization, and server-side idempotency keys on draw execution.
