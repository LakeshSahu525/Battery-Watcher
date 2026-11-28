# Android Release & GitHub Deployment Checklist

Because this workspace contains the **VoltGuard** web application and specification (and does not include the native Kotlin/Gradle Android module or Android SDK), follow these steps from your local machine containing your Android project to push and ship an Android release APK.

## 1. Initialize Git and Push to GitHub

```bash
git init
git add .
git commit -m "Add VoltGuard web app, documentation, and release workflows"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## 2. Enable GitHub Pages

1. Open your GitHub repository → **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Pushing to `main` triggers `.github/workflows/deploy-pages.yml`, runs `batteryCareEngine.test.ts` and `tsc --noEmit`, and publishes `dist/` to GitHub Pages.

## 3. Configure Android Release Signing Secrets

In your Android Gradle project (`app/build.gradle.kts`), read signing properties from `System.getenv(...)` when `KEYSTORE_FILE` is present, and add these Repository Secrets under **Settings → Secrets and variables → Actions**:

| Secret Name | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded `.jks` release keystore (`base64 -w 0 release.jks`) |
| `KEYSTORE_PASSWORD` | Keystore password |
| `KEY_ALIAS` | Signing key alias |
| `KEY_PASSWORD` | Signing key password |

## 4. Tag and Publish the Android Release APK

Place your native Android Gradle project in the repository root (or `android/`), verify locally with `./gradlew testDebugUnitTest lint assembleRelease`, then push a release tag:

```bash
git tag v1.0.0
git push origin v1.0.0
```

Tagging `v1.0.0` triggers `.github/workflows/android-release.yml`, which runs tests and lint, builds the release `.apk`, generates `SHA256SUMS.txt`, and publishes the GitHub Release.
