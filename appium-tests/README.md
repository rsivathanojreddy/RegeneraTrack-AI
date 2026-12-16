# RegeneraTrack AI — Node.js Appium Mobile QA Suite (105 Unique Cases)

Node.js (`webdriverio` + `exceljs`) Appium automation suite for **`RegeneraTrack-AI.apk`** (`com.example.regeneratrackai` / `.MainActivity`) covering **UI/UX**, **Functional**, **Unit**, **Validation**, and **Deployable Status** testing, with a 5-sheet **Excel Analysis Report (`.xlsx`)**.

## Coverage (105 Unique Test Cases)

- **UI/UX (`MOB-UIX-001`–`MOB-UIX-022`, 22 cases)**: Native splash/MainActivity, responsive mobile WebView viewport, login branding/tabs, password toggle, modals, Tailwind rendering, and authenticated mobile page UI/UX.
- **Functional (`MOB-FNC-001`–`MOB-FNC-033`, 33 cases)**: APK launch, `NATIVE_APP` ↔ `WEBVIEW` switching, background/resume lifecycle, backend health, route guards, hardware back stability, and full clinical pipeline through logout.
- **Unit (`MOB-UNT-001`–`MOB-UNT-018`, 18 cases)**: Multimodal fusion scoring, risk tiers, clamping, `capacitor.config.json`, `build.gradle`, `AndroidManifest.xml`, `computeMetrics()`, PNG fixture, and suite uniqueness check.
- **Validation (`MOB-VAL-001`–`MOB-VAL-018`, 18 cases)**: Mobile HTML5 input bounds & constraints, invalid login rejection, backend API `401`/`422` validation checks, and Capacitor CORS preflight.
- **Deployable Status (`MOB-DEP-001`–`MOB-DEP-014`, 14 cases)**: APK binary check, Capacitor bundled WebView assets, synced `appId`, Android SDK/ADB path, Gradle wrapper, `MainActivity.java`, launcher icons/splash, Firebase rules, `webdriverio` deps, ADB device & Appium server readiness, and CI workflow.

## Commands

```powershell
cd appium-tests
npm install

# Check ADB device + Appium server readiness
npm run preflight

# Run offline-capable checks (Unit, Backend API Validation, APK/Capacitor Deployable Status) + generate Excel report
npm run audit:offline

# Run report generator verification (Excel + HTML + Summary + Logs + Pages index)
npm run verify-report

# Run full live Appium tests on attached Android device/emulator
$env:APPIUM_TEST_EMAIL="your-verified-user@hospital.org"
$env:APPIUM_TEST_PASSWORD="your-password"
npm test
```

## Standardized Output (`Test Results/`)

Running `npm test` or `npm run audit:offline` generates:

```
Test Results/
├── Excel/
│   └── Automation_Test_Report.xlsx
├── HTML/
│   ├── execution-report.html
│   ├── summary.md
│   ├── screenshots/
│   └── logs/
├── Screenshots/
├── Logs/
│   └── appium-execution.log
└── Summary/
    └── summary.md
```

## CI/CD & GitHub Pages Report Hosting

- **Appium E2E Workflow (`.github/workflows/android-e2e.yml`)**: Checks out source code, starts the FastAPI backend, builds the Android Debug APK via Capacitor & Gradle, launches an Android API 33 Emulator (`reactivecircus/android-emulator-runner`), installs `RegeneraTrack-AI.apk`, runs `npm test` against Appium 2 (`uiautomator2`), uploads `Test Results/` (`if: always()`), and posts the summary to `$GITHUB_STEP_SUMMARY`.
- **Report Publishing Workflow (`.github/workflows/deploy-reports.yml`)**: Runs after `android-e2e.yml` completes (or via `workflow_dispatch`), archives `reports/latest/` and `reports/history/build-NNN/` on the `reports-archive` branch, builds `frontend/dist`, overlays `reports/`, and deploys to GitHub Pages.
- **Repository Settings**: Set **Settings -> Pages -> Build and deployment -> Source** to **GitHub Actions** and optionally configure `APPIUM_TEST_EMAIL` and `APPIUM_TEST_PASSWORD` repository secrets for authenticated WebView UI flows.
- **Live Report URL**: `https://<github-username>.github.io/<repository-name>/reports/latest/execution-report.html`
