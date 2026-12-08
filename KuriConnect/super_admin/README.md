# KuriConnect Super Admin (`super_admin/`)

React + Vite + Tailwind web administration console for KuriConnect Super Administrators.

## Phase 3 Implemented
- **Green & White Fintech Design System** (`#166534`, `#15803D`, `#22C55E`, `#DCFCE7`, `#F5F9F5`, `#FFFFFF`, `#172B1B`, `#64748B`, `#E2E8E2`) with Light and Dark theme toggle and zero blue/navy colors.
- **Super Admin Auth (`SUPER_ADMIN` role enforced)** with rotating refresh token handling.
- **Dashboard:** Financial KPIs, green cycle-collection & scheme-mode charts (`Recharts`), and recent audit feeds.
- **Chitty Host Governance:** Searchable table with Approve / KYC Verify / Suspend actions.
- **Schemes & Legal Compliance Gates:** 4-point compliance checklist modal (`hostKycVerified`, `schemeAgreementSigned`, `jurisdictionDrawPermitted`, `escrowOrSecurityDepositVerified`) controlling `liveOperationsEnabled`.
- **Lucky Draws & Cancellations Monitor:** Immutable draw sessions & cancellation requests table.
- **Jurisdiction Rules & Scheme Templates:** Regional permission rules (`AUCTION`, `DRAW`, `HYBRID`) and configurable template creation.
- **Immutable Audit Logs:** Combined Draw & Auth audit streams.

## Quick Start
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
