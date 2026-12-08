# KuriConnect — Business Logic, Configurable Rules & Compliance

## 1. Multi-Mode Scheme Configuration

KuriConnect does **not** hardcode a single winner selection or financial calculation model across all schemes. Each scheme stores an explicit rule configuration (`scheme.rules` + `scheme_templates`) validated against local legal constraints.

### Supported Scheme Modes
1. **Auction-Based (`AUCTION`):**
   - Eligible members submit discount bids within configured min/max discount bounds (e.g., 5%–30% of chit value).
   - Lowest/highest valid bid (per scheme agreement) wins the cycle prize; remaining discount after Host commission is distributed as dividend among active members according to the configured dividend formula.
   - Tie-breaking rules are configurable (`EARLIEST_BID`, `SERVER_TIEBREAK_DRAW`).
2. **Draw-Based (`DRAW`):**
   - Uses the **Lucky Draw** module for eligible members.
   - Prize payout is computed from the scheme's configured formula (e.g., `FIXED_POOL`: total pool minus foreman/host commission, or `FIXED_DEDUCTION_DIVIDEND`).
   - Supports configurable duplicate-winner policy (`allowDuplicateWinners: false` by default so every member wins once across a full cycle, or `true` if explicitly configured and permitted).
3. **Hybrid (`HYBRID`):**
   - Supports schemes where certain cycles or tie-breaks fall back to Draw-Based selection when no valid auction bids are received, subject to explicit legal permission.

---

## 2. Configurable Eligibility Rules

Before any auction or Lucky Draw executes, the backend evaluates eligibility dynamically using scheme-specific rules:
- `member.status === "ACTIVE"` (excludes `DEFAULTED` or `WITHDRAWN`).
- `allowDuplicateWinners`: if `false`, excludes members where `hasWon === true`.
- `requireZeroArrears`: if `true`, member must have `PAID` status for all cycles `1 .. currentCycle` (or up to `currentCycle - graceCycles`).
- `minPaidInstallmentsForEligibility`: minimum completed installment count required to enter the draw/auction.
- `manualExclusion`: Host/Admin administrative hold with logged reason.

Every eligibility check produces a transparent **eligible list** and **excluded list with reasons** stored inside the `draw_sessions` snapshot.

---

## 3. Legal & Administrative Compliance Gate

> **Hard Gate:** Live draw and live auction operations **cannot** be enabled unless all required legal and administrative checks are verified and approved by a `SUPER_ADMIN`.

### Required Gate Conditions (`scheme.liveOperationsEnabled === true`)
1. **Host Verification:** `host.hostProfile.kycStatus === "VERIFIED"` and `host.status === "ACTIVE"`.
2. **Jurisdiction Check:** `scheme.mode` (`DRAW` / `AUCTION` / `HYBRID`) is permitted in `scheme.jurisdiction` (e.g., regional chit fund regulations; prize-chit/draw restrictions enforced per jurisdiction table).
3. **Scheme Agreement:** Signed/approved `agreementTemplateId` and version attached.
4. **Compliance Record:** Latest `compliance_checks` document for the scheme has:
   - `hostKycVerified: true`
   - `schemeAgreementSigned: true`
   - `jurisdictionDrawPermitted: true`
   - `escrowOrSecurityDepositVerified: true`
   - `decision: "APPROVED"`

### Enforcement
- Express middleware `requireComplianceApproved` guards every live auction and Lucky Draw endpoint (`/lucky-draw/execute`, `/auctions/open`, etc.).
- If any gate condition fails or compliance is `SUSPENDED` / `REVOKED`, the backend returns `403 Forbidden` with code `COMPLIANCE_GATE_BLOCKED` and logs the attempt.
