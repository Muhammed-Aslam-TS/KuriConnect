# KuriConnect — MongoDB Database Design

All monetary fields use `Decimal128` (or integer minor units / paise) to prevent floating-point rounding drift. All timestamps are stored in UTC (`Date`).

---

## 1. Collections Overview

1. `users` — Super Admins & Chitty Hosts authentication and RBAC profiles
2. `refresh_tokens` — Hashed rotating refresh tokens & revocation metadata
3. `scheme_templates` — Configurable agreement & rule templates (auction-based / draw-based)
4. `schemes` — Individual Chitty schemes operated by a Host
5. `compliance_checks` — Legal & administrative verification gate records per scheme/host
6. `members` — Enrolled scheme members (managed by Host; no member mobile app)
7. `installments` — Periodic payment/collection records per member & cycle
8. `auctions` — Auction-based cycle bidding & winner settlement records
9. `draw_sessions` — Immutable-once-finalized Lucky Draw sessions with participant snapshots
10. `draw_audit_logs` — Append-only cryptographic & operational audit trail
11. `draw_cancellation_requests` — Formal cancellation & correction workflow records

---

## 2. Collection Schemas & Indexes

### 2.1 `users`
- `_id`: ObjectId
- `email`: String (unique, lowercase)
- `phone`: String (unique)
- `passwordHash`: String (`argon2id` / `bcrypt`)
- `role`: Enum `["SUPER_ADMIN", "CHITTY_HOST"]`
- `fullName`: String
- `hostProfile`: `{ businessName, licenseNumber, jurisdiction, kycStatus: "PENDING" | "VERIFIED" | "REJECTED" }`
- `status`: Enum `["ACTIVE", "SUSPENDED", "PENDING_APPROVAL"]`
- `themePreference`: Enum `["LIGHT", "DARK", "SYSTEM"]`
- `createdAt`, `updatedAt`: Date
- **Indexes:** `{ email: 1 }` (unique), `{ phone: 1 }` (unique), `{ role: 1, status: 1 }`

### 2.2 `schemes`
- `_id`: ObjectId
- `schemeCode`: String (unique, e.g., `KC-2026-0042`)
- `hostId`: ObjectId (ref `users`)
- `title`: String
- `mode`: Enum `["AUCTION", "DRAW", "HYBRID"]` (must be legally permitted in `jurisdiction`)
- `jurisdiction`: String (e.g., `"IN-KL"`, `"IN-TN"`, etc.)
- `totalValue`: Decimal128
- `memberCapacity`: Number
- `totalCycles`: Number
- `currentCycle`: Number
- `installmentAmount`: Decimal128
- `commissionPercent`: Decimal128
- `rules`:
  - `allowDuplicateWinners`: Boolean (default `false`)
  - `minPaidInstallmentsForEligibility`: Number (default `1`)
  - `requireZeroArrears`: Boolean (default `true`)
  - `prizeCalculationFormula`: String / Enum (`"FIXED_POOL"`, `"DISCOUNT_DIVIDEND"`, `"CUSTOM"`)
  - `agreementTemplateId`: ObjectId (ref `scheme_templates`)
  - `agreementVersion`: String
- `complianceStatus`: Enum `["DRAFT", "PENDING_REVIEW", "APPROVED", "SUSPENDED", "EXPIRED"]`
- `liveOperationsEnabled`: Boolean (server-enforced: can only be `true` when `complianceStatus === "APPROVED"`)
- `status`: Enum `["DRAFT", "ACTIVE", "COMPLETED", "CANCELLED"]`
- `createdAt`, `updatedAt`: Date
- **Indexes:** `{ schemeCode: 1 }` (unique), `{ hostId: 1, status: 1 }`, `{ complianceStatus: 1 }`

### 2.3 `compliance_checks`
- `_id`: ObjectId
- `schemeId`: ObjectId (ref `schemes`)
- `hostId`: ObjectId (ref `users`)
- `jurisdiction`: String
- `legalPermitNumber`: String
- `documentUrls`: [String]
- `checklist`:
  - `hostKycVerified`: Boolean
  - `schemeAgreementSigned`: Boolean
  - `jurisdictionDrawPermitted`: Boolean
  - `escrowOrSecurityDepositVerified`: Boolean
- `reviewedBy`: ObjectId (ref `users`, `SUPER_ADMIN`)
- `decision`: Enum `["PENDING", "APPROVED", "REJECTED", "REVOKED"]`
- `notes`: String
- `reviewedAt`: Date
- `createdAt`, `updatedAt`: Date
- **Indexes:** `{ schemeId: 1, createdAt: -1 }`, `{ decision: 1 }`

### 2.4 `members`
- `_id`: ObjectId
- `schemeId`: ObjectId (ref `schemes`)
- `hostId`: ObjectId (ref `users`)
- `memberNumber`: String (unique per scheme, e.g., `"M-001"`)
- `fullName`: String
- `phone`: String
- `kycReference`: String
- `status`: Enum `["ACTIVE", "DEFAULTED", "WITHDRAWN"]`
- `hasWon`: Boolean (default `false`)
- `wonCycle`: Number (nullable)
- `wonSessionId`: String (nullable)
- `joinedAt`: Date
- **Indexes:** `{ schemeId: 1, memberNumber: 1 }` (unique), `{ schemeId: 1, hasWon: 1, status: 1 }`

### 2.5 `installments`
- `_id`: ObjectId
- `schemeId`: ObjectId (ref `schemes`)
- `memberId`: ObjectId (ref `members`)
- `cycleNumber`: Number
- `dueDate`: Date
- `amountDue`: Decimal128
- `amountPaid`: Decimal128
- `paymentStatus`: Enum `["PAID", "PARTIAL", "UNPAID", "WAIVED"]`
- `paidAt`: Date
- `recordedBy`: ObjectId (ref `users`)
- **Indexes:** `{ schemeId: 1, cycleNumber: 1, memberId: 1 }` (unique)

### 2.6 `draw_sessions` (Immutable Once Finalized)
- `_id`: ObjectId
- `drawSessionId`: String (unique public UUID/ULID, e.g., `DRW-20261208-9F4A2C`)
- `schemeId`: ObjectId (ref `schemes`)
- `hostId`: ObjectId (ref `users`)
- `cycleNumber`: Number
- `idempotencyKey`: String (unique per scheme+cycle active draw)
- `status`: Enum `["INITIALIZED", "FINALIZED", "CANCELLED", "SUPERSEDED"]`
- `participantSnapshot`: Array of `{ memberId, memberNumber, fullName, eligibilityReason, wheelIndex }`
- `excludedSnapshot`: Array of `{ memberId, memberNumber, fullName, exclusionReason }`
- `serverSeedHash`: String (SHA-256 commitment generated at initialization)
- `serverSeedRevealed`: String (revealed only upon finalization)
- `winner`:
  - `memberId`: ObjectId
  - `memberNumber`: String
  - `fullName`: String
  - `wheelIndex`: Number
  - `prizeAmount`: Decimal128
- `verificationHash`: String (`SHA-256(drawSessionId + schemeId + cycleNumber + sortedParticipantIds + winner.memberId + serverSeedRevealed + finalizedAtISO)`)
- `initializedAt`: Date
- `finalizedAt`: Date
- `isImmutable`: Boolean (`true` once `FINALIZED`)
- `cancellationRequestId`: ObjectId (nullable)
- **Indexes:**
  - `{ drawSessionId: 1 }` (unique)
  - Partial unique index `{ schemeId: 1, cycleNumber: 1 }` where `status` in `["INITIALIZED", "FINALIZED"]` — **prevents multiple active/finalized draws or re-spins for the same cycle!**
  - `{ hostId: 1, finalizedAt: -1 }`

### 2.7 `draw_audit_logs` (Append-Only)
- `_id`: ObjectId
- `eventType`: Enum `["DRAW_INITIALIZED", "DRAW_EXECUTED", "DRAW_FINALIZED", "RESULT_VERIFIED", "CANCELLATION_REQUESTED", "CANCELLATION_APPROVED", "CANCELLATION_REJECTED", "CORRECTION_ISSUED", "UNAUTHORIZED_RESPIN_ATTEMPT"]`
- `drawSessionId`: String
- `schemeId`: ObjectId
- `actorId`: ObjectId
- `actorRole`: String
- `ipAddress`: String
- `userAgent`: String
- `payloadSnapshot`: Object
- `previousLogHash`: String (hash-chained audit log)
- `eventHash`: String
- `createdAt`: Date
- **Database Guard:** Application repository exposes `insertOne` ONLY; no `update` or `delete` operations are permitted on `draw_audit_logs`.
- **Indexes:** `{ drawSessionId: 1, createdAt: 1 }`, `{ schemeId: 1, createdAt: -1 }`

### 2.8 `draw_cancellation_requests`
- `_id`: ObjectId
- `drawSessionId`: String
- `schemeId`: ObjectId
- `requestedBy`: ObjectId (Chitty Host)
- `reasonCode`: Enum `["TECHNICAL_FAILURE", "DISPUTED_ELIGIBILITY", "REGULATORY_HOLD", "HOST_ERROR"]`
- `reasonDetails`: String
- `evidenceUrls`: [String]
- `status`: Enum `["PENDING_SUPER_ADMIN", "APPROVED", "REJECTED"]`
- `reviewedBy`: ObjectId (Super Admin)
- `reviewNotes`: String
- `reviewedAt`: Date
- `createdAt`: Date
- **Indexes:** `{ status: 1, createdAt: -1 }`, `{ drawSessionId: 1 }`
