
# CodeBuilder — Cloud Android Build MVP

A starter web IDE with Monaco Editor and a separate Docker-based Android build service.

## Requirements
- Node.js 20+
- npm
- Docker Engine (for APK/AAB builds)
- 6–8 GB RAM recommended for Android SDK/Gradle builds

## Run locally

### 1) Web IDE
```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```
Open http://localhost:3000

### 2) Build API
In another terminal:
```bash
cd build-server
cp .env.example .env
npm install
npm run dev
```
Build API listens on http://localhost:4000.

### 3) Build worker image
```bash
cd build-server
docker build -t codebuilder-android:latest .
```

Set `BUILD_API_URL=http://localhost:4000` in `web/.env.local`.

## First test
The IDE starts with a sample Android Gradle project. Choose **Build APK** or **Build AAB**.
The browser sends the current project files as a ZIP to the build API. The API runs Gradle inside a Docker container and exposes the artifact for download.

- APK output: `app/build/outputs/apk/debug/app-debug.apk`
- AAB output: `app/build/outputs/bundle/release/app-release.aab`

The sample release AAB is unsigned. To publish on Google Play, configure secure signing with a keystore and credentials stored as secrets in the build service. Never put signing keys in source code or browser storage.

## Supported scope
- Monaco Editor provides editing and syntax support for many languages.
- Android APK/AAB builds require a compatible Android Gradle project.
- This MVP runs Android Gradle projects. Flutter, React Native, web-to-APK, iOS, Python, PHP, etc. need separate build adapters/toolchains.
- Files are currently held in browser memory until build/download. Add authenticated persistent project storage before public launch.

## Production hardening — required before public users
1. Add Firebase Authentication and verify ID tokens in the build API.
2. Store projects/artifacts in object storage; use signed, expiring download URLs.
3. Replace in-memory jobs with Redis + a durable queue.
4. Run each build in a dedicated isolated worker/VM. Build scripts are untrusted code. Docker alone is not a complete multi-tenant security boundary.
5. Enforce per-user quotas, upload limits, timeouts, CPU/RAM/disk limits, network policy, malware scanning and artifact retention.
6. Add secure signing: per-user/app keystore encryption, secret injection only at build time, no logging of secrets.
7. Add billing/usage metering and admin monitoring.

## Project layout
- `web/` — Next.js + Monaco browser IDE
- `build-server/` — Express API, job handling, Docker build runner
- `build-server/android-build/` — Docker image and sample Gradle project
