# VoltGuard — Battery Care Assistant

VoltGuard is a lightweight, offline-first battery-care assistant designed to help users maintain consistent post-replacement charging habits through configurable thresholds, session-based target reminders, thermal warnings, and local charging history.

## About

VoltGuard focuses on **reliable, non-duplicated reminders** with minimal overhead and zero unnecessary permissions or network access. It includes:

- **Web Application & Interactive Telemetry Simulator** (built with React, TypeScript, and Tailwind CSS) implementing the complete reminder state machine, browser Battery Status API bridge (`navigator.getBattery()`), haptic cues (`navigator.vibrate()`), and local session storage.
- **Native Android Implementation Specification** in [`public/assets/aistudio/battery_care_android_development_plan_38c09fee.md`](public/assets/aistudio/battery_care_android_development_plan_38c09fee.md) alongside CI/CD release workflows for GitHub Pages and Android APK releases.

## Features

- **Low-Battery & Critical Reminders**: Default `40%` normal reminder and optional `30%` critical-low alert with `3%` hysteresis reset to prevent boundary flapping, plus automatic dismissal when charging starts.
- **Session-Based Charging Target (`80%` Default)**: Notifies and vibrates once per charging session (ignoring `79–80%` jitter), handles sessions starting above target (`85%`), supports `Snooze 15m` and `Top Up +10%`, and auto-dismisses when unplugged.
- **Thermal Guard (`40°C` Default)**: Warns once per thermal spike while charging, displays `Unavailable` cleanly if a sensor is absent, and re-arms only after a `3°C` cooldown or new session.
- **Nested Settings & Validation**: Quick presets (*Daily Care*, *Travel Day*, *Gentle Desk*), custom sliders enforcing `critical < reminder < target` (`1–100%`), haptic pattern testing, and Quiet Hours overnight mode.
- **Local-Only Charging History**: Records session start/end timestamps, charge percentages, charge source, target hit rate, and peak temperature with CSV/JSON export and one-click clear.
- **Xiaomi MIUI / HyperOS Reliability Guide**: Interactive setup checklist covering Autostart, unrestricted battery usage, notification channels, Recents locking, and built-in system charging protection.

## Honest Limitations

- **No Automatic Physical Charge Cutoff**: Standard third-party Android apps and web apps cannot physically disconnect charger power at `80%` without root or OEM-privileged APIs. VoltGuard notifies and vibrates so you can unplug manually or enable your device's built-in Battery Protection setting.
- **Browser vs. Native Android**: Running in a browser uses either the interactive simulator or the Web Battery Status API (which omits hardware temperature on most desktop browsers). Native Android background broadcasts, MIUI Autostart, and `VibratorManager` require the native Kotlin Android build.
- **Android Background Limits**: Force-stopping an Android app halts background receivers until relaunched, and OEM battery managers may delay background work unless unrestricted battery access is granted.

## Local Development

```bash
npm install
npm run dev
```

Run unit tests and type-checking:

```bash
npx tsx --test src/logic/batteryCareEngine.test.ts
npx tsc --noEmit
npm run build
```

## GitHub Pages Deployment

The workflow at `.github/workflows/deploy-pages.yml` automatically runs unit tests, type-checks, builds the Vite app with relative asset paths (`GITHUB_PAGES=true`), and deploys `dist/` to GitHub Pages on every push to `main`.

1. Push this repository to GitHub on the `main` branch.
2. In your GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.

## Android Release Workflow

The workflow at `.github/workflows/android-release.yml` runs on version tags (`v*`) or manual dispatch to test, lint, build a signed release APK, generate a SHA-256 checksum, and publish a GitHub Release. See [`docs/ANDROID_RELEASE_CHECKLIST.md`](docs/ANDROID_RELEASE_CHECKLIST.md) for signing secrets and tag-push instructions.
