# KuriConnect — Lucky Draw & Server-Side Security Specification

## 1. Core Security Mandate

> **The backend must determine the winner.**
> The Flutter spinning wheel animation must **never** select the winner, use `dart:math` `Random()` to decide outcomes, or allow a host to re-spin until a preferred result appears.

---

## 2. End-to-End Lucky Draw Lifecycle

```text
[Host Opens Lucky Draw]
        |
        v
1. Select Active Draw-Enabled Scheme
   (Backend verifies: scheme.status == ACTIVE,
    scheme.mode in [DRAW, HYBRID],
    scheme.liveOperationsEnabled == true,
    compliance.decision == APPROVED)
        |
        v
2. Load Eligible Members & Snapshot Preview
   GET /api/v1/schemes/:id/lucky-draw/eligible-members?cycle=N
   - Evaluates configured eligibility rules & duplicate-winner rules
   - Returns eligible list + excluded list with reasons
        |
        v
3. Initialize & Execute Server-Side Draw (Single Atomic Request)
   POST /api/v1/schemes/:id/lucky-draw/execute
   Headers: Idempotency-Key: <uuid>
   - Backend validates host ownership, compliance gate, cycle lock
   - Checks partial unique index (no existing INITIALIZED/FINALIZED draw for cycle N)
   - Captures immutable participantSnapshot ordered deterministically (wheelIndex 0..k-1)
   - Generates cryptographic seed (`crypto.randomBytes(32)`)
   - Selects winner using `crypto.randomInt(0, eligibleCount)`
   - Persists `draw_sessions` record with status = FINALIZED, `isImmutable = true`
   - Marks winning member `hasWon = true` (if duplicate winners disallowed)
   - Appends hash-chained `DRAW_FINALIZED` event to `draw_audit_logs`
   - Returns:
     {
       drawSessionId,
       participantSnapshot,
       winner: { memberId, memberNumber, fullName, wheelIndex, prizeAmount },
       verificationHash,
       finalizedAt
     }
        |
        v
4. Flutter Spinning Wheel Animation (Deterministic Visual Target)
   - Wheel builds segments from `participantSnapshot` (in exact `wheelIndex` order)
   - Calculates exact target rotation angle so `winner.wheelIndex` lands cleanly under the top pointer
   - Plays smooth multi-turn deceleration animation (e.g., 5–7 full rotations + easing curve `Curves.easeOutQuart` / custom spring settle)
   - Upon animation completion, transitions to the Winner Announcement view
        |
        v
5. Post-Draw Verification & Reporting
   - Winner screen displays verification hash & drawSessionId
   - Any client or auditor can verify via GET /api/v1/lucky-draw/verify/:drawSessionId
   - Host & Super Admin can download signed PDF / CSV Draw Reports
```

---

## 3. Anti-Tampering & Anti-Respin Protections

1. **Cycle-Level Lock:**
   - MongoDB partial unique index on `draw_sessions(schemeId, cycleNumber)` for `status ∈ {INITIALIZED, FINALIZED}` guarantees at the database engine level that two draws cannot coexist for the same cycle.
   - If a Host taps "Start Draw" twice, or reinstalls/restarts the app and tries to spin again for Cycle `N`, the backend returns `409 Conflict` with the already-finalized `drawSessionId` and `winner`, logs an `UNAUTHORIZED_RESPIN_ATTEMPT` audit event, and the UI displays the finalized winner instead of spinning again.
2. **Pre-Committed / Verifiable Randomness:**
   - Backend uses Node.js `crypto.randomInt` (CSPRNG) and generates a 256-bit `serverSeed`.
   - `verificationHash = SHA256(drawSessionId | schemeId | cycleNumber | participantIds | winnerMemberId | serverSeed | finalizedAtISO)`.
   - Anyone with the draw report can recompute `verificationHash` or call `/verify/:drawSessionId` to confirm the record has not been altered.
3. **Immutable Finalized Records:**
   - Mongoose pre-hooks / service-layer guards reject `updateOne`, `findOneAndUpdate`, or `deleteOne` on any `draw_sessions` document where `isImmutable === true` (except transitioning `status` from `FINALIZED` -> `CANCELLED` exclusively via the Super Admin Cancellation Approval workflow, while retaining all original fields intact).

---

## 4. Cancellation & Correction Workflow

If a genuine administrative or regulatory error occurred (e.g., a member was mistakenly marked eligible before a bank cheque bounced):

1. **Host Submits Cancellation Request:**
   - `POST /api/v1/lucky-draw/:drawSessionId/cancellation-request`
   - Requires `reasonCode`, detailed explanation, and supporting evidence.
   - Creates a `draw_cancellation_requests` record with `status: PENDING_SUPER_ADMIN`.
   - Logs `CANCELLATION_REQUESTED` in `draw_audit_logs`.
2. **Super Admin Review (in `super_admin/`):**
   - Super Admin inspects participant snapshot, original winner, audit trail, and evidence.
   - **Approve:**
     - Inside a MongoDB multi-document transaction:
       - Original `draw_sessions` record transitions `status: "CANCELLED"` (original winner & snapshot remain preserved for historical audit!).
       - Winning member's `hasWon` is reverted only if no other finalized draw exists for them.
       - Audit log records `CANCELLATION_APPROVED` + `CORRECTION_ISSUED`.
       - Because the partial unique index ignores `CANCELLED` sessions, the Host is now permitted to run a fresh draw for that cycle.
   - **Reject:**
     - Original draw remains `FINALIZED`, `CANCELLATION_REJECTED` is logged.

---

## 5. Flutter Spinning Wheel UX Requirements

- **Theme:** Green & White (`#166534`, `#15803D`, `#22C55E`, `#DCFCE7`, `#FFFFFF`) — zero blue/navy.
- **Wheel Rendering (`CustomPainter`):**
  - Supports 2 to 100+ segments gracefully (auto-scales label font, shows member number `M-014` or truncated name + number on dense wheels).
  - Crisp borders (`#E2E8E2` / `#FFFFFF`), subtle drop shadow, top fixed pointer triangle with emerald/white contrast.
  - Smooth haptic feedback ticks (optional subtle vibration as segment boundaries pass the pointer).
- **Deterministic Landing Math:**
  - Segment angle $\Delta\theta = \frac{2\pi}{N}$.
  - Segment $i$ center angle $= i \cdot \Delta\theta + \frac{\Delta\theta}{2}$.
  - Target angle aligns `winner.wheelIndex` center (with a small bounded visual offset strictly within $\pm 30\%$ of $\frac{\Delta\theta}{2}$ so it never touches a border) directly under the top pointer ($-\frac{\pi}{2}$) after $K \ge 6$ full clockwise revolutions.
- **Winner Announcement Screen:**
  - Displays Winner Name, Member Number, Prize Amount, Scheme Name, Cycle #, Draw Session ID, Timestamp, Verification Hash badge, and **Download Draw Report** button.
- **Draw History & Reporting:**
  - Searchable/filterable Draw History table inside both Flutter Host App and React Super Admin Panel.
  - Exportable **PDF Draw Certificate** and **CSV Audit Export** generated by the backend in Green & White branding.
