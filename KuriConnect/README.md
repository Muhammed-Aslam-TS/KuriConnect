# KuriConnect

**KuriConnect** is a Chitty (Kuri) Scheme Management Platform consisting of three tightly integrated applications:

1. **Backend API & Audit Engine (`backend/`)** — Node.js / Express / MongoDB service providing authentication, role-based access control (Super Admin & Chitty Host), configurable scheme rules (auction-based and draw-based), legal/compliance gating, and cryptographically verifiable server-side Lucky Draw execution.
2. **React Super Admin Panel (`super_admin/`)** — Web-based administration console for platform governance, host onboarding, scheme approval, legal/compliance verification, audit log inspection, and draw cancellation/correction approvals.
3. **Flutter Chitty Host Application (`mobile_app/`)** — Mobile application exclusively for **Chitty Hosts** to manage active schemes, members, collections, auctions, and the **Lucky Draw** spinning wheel module.

> **Important Scope Note:** There is **no member mobile application**. Member participation, eligibility, and draw results are managed through the Chitty Host application and audited through the backend and Super Admin panel.

## Repository Structure

```text
KuriConnect/
  mobile_app/    # Flutter Chitty Host application (no member mobile app)
  backend/       # Node.js / Express + MongoDB backend & Lucky Draw security engine
  super_admin/   # React Super Admin web dashboard
  docs/          # Architecture, UI/UX design system, DB schema, API & Lucky Draw specs
```

## Documentation Index

- [Architecture & System Overview](docs/ARCHITECTURE.md)
- [Green & White Design System](docs/DESIGN_SYSTEM.md)
- [MongoDB Database Design](docs/DATABASE_DESIGN.md)
- [Lucky Draw & Server-Side Security Specification](docs/LUCKY_DRAW_SPEC.md)
- [Business Logic, Compliance & Configurable Rules](docs/BUSINESS_LOGIC_AND_COMPLIANCE.md)
- [Development Roadmap & Testing Plan](docs/DEVELOPMENT_ROADMAP.md)

## Development Order

1. Backend architecture and authentication
2. MongoDB database design
3. React Super Admin panel
4. Flutter Chitty Host application
5. Lucky Draw backend APIs
6. Flutter spinning wheel animation
7. Draw history and reporting
8. Integration and security testing
