# KuriConnect — Green & White Fintech Design System

> **Strict Theme Rule:** **Do NOT use blue or navy blue** anywhere in the UI, charts, illustrations, splash screens, badges, or reports across `mobile_app/`, `super_admin/`, or backend-generated PDF reports.

---

## 1. Color Palette

### Light Theme (Primary Fintech Experience)

| Token Name | Hex Code | Usage |
| :--- | :--- | :--- |
| `primaryGreen` | `#166534` | Primary brand color, primary buttons, active nav items, sidebar headers, key financial callouts |
| `forestDeep` | `#14452F` | Hero wallet/portfolio card gradient base, floating capsule bottom nav bar, dark analytics card |
| `secondaryGreen` | `#15803D` | Hover states, secondary actions, chart accents, active tabs |
| `emerald` | `#22C55E` | Positive indicators, success states, live status dots, growth trends, wheel highlights |
| `limeAccent` | `#BEF264` | Active capsule nav pill, segmented toggle active pill, highlighted chart bar, circular CTA accents |
| `lightGreen` | `#DCFCE7` | Soft pill backgrounds, selected row highlights, icon badges, subtle banners |
| `background` | `#F5F9F5` | App canvas / page background (soft mint-tinted off-white) |
| `surfaceCard` | `#FFFFFF` | Cards, modals, tables, wheel container, form surfaces |
| `primaryText` | `#172B1B` | Headings, primary data values, table cell text |
| `secondaryText` | `#64748B` | Captions, metadata, labels, inactive nav text |
| `border` | `#E2E8E2` | Card hairlines, table dividers, input borders |

### Semantic Status Colors (Non-Blue)

| Role | Color | Hex | Background Tint |
| :--- | :--- | :--- | :--- |
| Success / Verified / Finalized | Emerald Green | `#15803D` | `#DCFCE7` |
| Warning / Pending Compliance | Amber | `#D97706` | `#FEF3C7` |
| Error / Cancelled / Disqualified | Crimson Red | `#DC2626` | `#FEE2E2` |
| Neutral / Archived | Forest Slate | `#475569` | `#F1F5F9` |

*(Note: Neutral slate `#64748B` is permitted strictly for secondary neutral text/icons; never use primary blue, royal blue, indigo, or navy blue for interactive accents, headers, charts, or branding.)*

### Dark Theme (Green-Branded Dark Mode)

Both the React Super Admin Panel and Flutter Chitty Host App support Light and Dark themes with Green as the primary brand color:

| Token Name | Dark Hex | Usage |
| :--- | :--- | :--- |
| `darkBackground` | `#0B140E` | Deep forest-charcoal app background |
| `darkSurfaceCard` | `#122017` | Elevated cards, drawers, modals |
| `darkSurfaceElevated` | `#182B1F` | Hover rows, wheel bezel, dropdowns |
| `darkPrimaryGreen` | `#22C55E` | Primary CTAs & active indicators on dark surfaces |
| `darkSecondaryGreen` | `#16A34A` | Secondary accents & chart fills |
| `darkLightGreenTint` | `#143320` | Selected badge/pill background |
| `darkPrimaryText` | `#ECFDF5` | Primary readable text |
| `darkSecondaryText` | `#94A3B8` | Muted labels |
| `darkBorder` | `#233D2C` | Subtle green-tinted borders |

---

## 2. Typography & Layout Standards

- **Typography:**
  - Web (`super_admin/`): `Plus Jakarta Sans` or `Inter` for UI + `JetBrains Mono` (`tabular-nums`) for currency, scheme IDs, draw session IDs, and verification hashes.
  - Mobile (`mobile_app/`): Google Fonts `Plus Jakarta Sans` / `Inter` + monospace tabular figures for amounts and member numbers.
- **Shapes & Elevation:**
  - Cards: `16px` border radius (`rounded-2xl`), `1px` border `#E2E8E2`, subtle green-tinted shadow (`0 4px 20px rgba(22, 101, 52, 0.06)`).
  - Buttons & Inputs: `10px–12px` border radius.
  - Status Pills: `9999px` pill radius.
- **Navigation & Dashboards:**
  - **Super Admin Panel:** Deep forest-green sidebar (`#166534` with `#FFFFFF` / `#DCFCE7` active states) or crisp white sidebar with `#166534` active rail, clean white cards on `#F5F9F5` canvas, green-palette financial charts (`#166534`, `#15803D`, `#22C55E`, `#86EFAC`), sortable/filterable data tables, responsive desktop & tablet/mobile drawers.
  - **Flutter Host App:** Clean `#FFFFFF` cards over `#F5F9F5` background, `#166534` bottom navigation / app bar accents, dark/light theme toggle.

---

## 3. Lucky Draw Wheel Visual Design

- **Wheel Container:** Clean white elevated card (`#FFFFFF`) with subtle shadow and `#E2E8E2` border.
- **Circular Wheel:** Large, responsive circular canvas (`CustomPainter` in Flutter) using alternating crisp Green & White segment palette:
  - Alternating segments: `#166534` (white text), `#FFFFFF` (`#172B1B` text), `#15803D` (white text), `#DCFCE7` (`#166534` text), `#22C55E` (white text) — ensuring adjacent segments always have high contrast and zero blue hues.
- **Outer Rim & Center Hub:** Metallic gold/emerald or `#166534` outer bezel with subtle tick markers; center hub button/emblem in `#166534` & `#FFFFFF`.
- **Pointer:** High-contrast top-mounted fixed pointer (e.g., `#166534` / `#22C55E` with `#FFFFFF` outline and drop shadow) clearly pointing to the winning segment edge.
- **Controls & States:**
  - **Start Draw** primary `#166534` button (disabled while locked, ineligible, or already drawn for the period).
  - **Winner Announcement Modal / Screen:** Celebratory emerald/green fintech card displaying winner name, member number, draw session ID, timestamp, verification hash, and actions to **View Details** or **Download Draw Report (PDF/CSV)**.
  - **Draw History Table:** Clean responsive table/list showing Cycle/Installment #, Draw Session ID, Winner Name & Number, Timestamp, Verification Status, and Report Download link.
