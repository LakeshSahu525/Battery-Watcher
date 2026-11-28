# About VoltGuard

**VoltGuard** is a privacy-first battery-care reminder assistant built to support healthy everyday charging routines (such as charging between 40% and 80%) after a phone battery replacement.

## Design Principles

- **Event-Driven & Lightweight**: Zero polling loops, zero analytics, zero cloud sync, and zero unnecessary permissions.
- **Non-Duplicated State Machine**: Uses session-scoped target flags and discharge-cycle hysteresis (`+3%` level / `-3°C` thermal cooldown) so alerts fire once when needed and clear automatically when resolved.
- **Truthful Telemetry**: Displays `Unavailable` rather than fabricating missing sensor readings, and clearly states that third-party apps notify users rather than physically cutting hardware power.
- **Local Data Ownership**: Preferences and charging session summaries stay strictly on-device with one-click CSV/JSON export and full clear controls.
