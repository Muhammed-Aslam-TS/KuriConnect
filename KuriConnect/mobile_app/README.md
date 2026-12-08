# KuriConnect Flutter Chitty Host App (`mobile_app/`)

Flutter mobile & desktop/web application exclusively for **Chitty Hosts** (no member mobile app).

## Phase 4 Implemented
- **Green & White Fintech Design System** (`lib/config/app_theme.dart`) with `#166534`, `#15803D`, `#22C55E`, `#DCFCE7`, `#F5F9F5`, `#FFFFFF`, `#172B1B`, `#64748B`, `#E2E8E2` and Light/Dark theme switching.
- **Chitty Host Auth & Onboarding** (`lib/providers/auth_provider.dart`, `lib/screens/login_screen.dart`) with JWT Bearer auth, automatic refresh token rotation, and `CHITTY_HOST` role enforcement.
- **Responsive Host Shell** (`lib/screens/home_shell.dart`) using `NavigationBar` (mobile) and `NavigationRail` (tablet/desktop).
- **Core Modules:**
  - `DashboardScreen` — portfolio KPIs and recent schemes.
  - `SchemesScreen` — configurable `DRAW`, `AUCTION`, and `HYBRID` scheme creation + compliance submission.
  - `SchemeDetailScreen` — Member enrollment, Cycle installment collection tracking, Live Auction bidding & finalization, and Rules/Compliance gate summary.
  - `LuckyDrawPlaceholderScreen` — host entry point ready for Phase 5 APIs & Phase 6 spinning wheel animation.
  - `SettingsScreen` — Host KYC status, theme switcher, and sign out.

## Verification
```bash
flutter analyze
flutter test
```
