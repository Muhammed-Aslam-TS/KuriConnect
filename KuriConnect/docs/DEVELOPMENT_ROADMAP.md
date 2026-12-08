# KuriConnect — Development Roadmap & Testing Plan

All implementation strictly follows the **8-phase development order** specified for KuriConnect.

---

## Mandatory 8-Phase Build Order

| Phase | Deliverable | Folder | Key Scope |
| :---: | :--- | :--- | :--- |
| **1** | Backend Architecture & Authentication | `backend/` | Express app skeleton, config, Helmet/CORS/rate-limiting, JWT + refresh token rotation, `SUPER_ADMIN` & `CHITTY_HOST` RBAC, error handling, centralized audit logger |
| **2** | MongoDB Database Design | `backend/` | Mongoose models, `Decimal128` monetary handling, partial unique indexes on `draw_sessions`, append-only `draw_audit_logs` guard, seed scripts |
| **3** | React Super Admin Panel | `super_admin/` | Green & White fintech UI (light + dark), financial dashboard & green charts, host KYC/approval, scheme compliance gates, draw cancellation approvals, global audit log viewer |
| **4** | Flutter Chitty Host Application | `mobile_app/` | Green & White fintech theme (light + dark, zero blue), Host login, dashboard, scheme & member management, installment tracking, auction management (No member app) |
| **5** | Lucky Draw Backend APIs | `backend/` | Eligibility evaluator, CSPRNG draw execution (`crypto.randomInt`), participant snapshots, anti-respin cycle lock, verification endpoint, cancellation requests & Super Admin resolution |
| **6** | Flutter Spinning Wheel Animation | `mobile_app/` | Lucky Draw screen, scheme & cycle selector, eligible member loader, `CustomPainter` Green & White wheel, deterministic server-winner landing animation, Winner Announcement UI |
| **7** | Draw History & Reporting | `backend/`, `mobile_app/`, `super_admin/` | Draw history tables across Host App & Super Admin, downloadable Green & White PDF Draw Certificates & CSV audit exports |
| **8** | Integration & Security Testing | `backend/`, `mobile_app/`, `super_admin/` | Automated API & RBAC tests, anti-respin concurrency tests, hash verification tests, compliance gate block tests, UI responsiveness & theme verification |

---

## Phase 8 Security & Integration Test Matrix

1. **Authentication & RBAC:**
   - Host cannot access Super Admin routes (`/admin/*`).
   - Host A cannot view or trigger draws for Host B's schemes.
2. **Compliance Gate Enforcement:**
   - Attempting `POST /lucky-draw/execute` on a `DRAFT` or `PENDING_REVIEW` scheme fails with `403 COMPLIANCE_GATE_BLOCKED`.
3. **Server-Side Draw Security & Anti-Respin:**
   - Concurrent `POST /lucky-draw/execute` requests for the same `(schemeId, cycleNumber)` result in exactly 1 finalized draw and `409 Conflict` for duplicates.
   - `UNAUTHORIZED_RESPIN_ATTEMPT` is recorded in `draw_audit_logs`.
   - Updating or deleting a finalized `draw_sessions` document via repository/model is rejected.
   - Verification endpoint recalculates SHA-256 hash and confirms integrity.
4. **Cancellation & Correction Auditability:**
   - Host request -> Super Admin approval marks original session `CANCELLED` (preserving original snapshot & winner), logs `CANCELLATION_APPROVED`, and allows a corrective draw for that cycle.
5. **Visual Theme Compliance:**
   - Static & visual checks confirm Green (`#166534`, `#15803D`, `#22C55E`, `#DCFCE7`, `#F5F9F5`) & White (`#FFFFFF`) palette across Flutter, React, and PDF outputs with zero blue/navy primary/brand colors.
