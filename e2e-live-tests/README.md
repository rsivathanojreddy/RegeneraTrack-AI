# RegeneraTrack AI — Live GitHub Pages Deployment & POM Selenium E2E Suite

Page Object Model (POM) Selenium WebDriver test suite targeting the live deployed **GitHub Pages** site (`https://rsivathanojreddy.github.io/RegeneraTrack-AI/`) — never `localhost` or local development servers.

## Folder Structure

```text
e2e-live-tests/
├── package.json
├── README.md
└── src/
    ├── config/
    │   └── env.js                     # BASE_URL env config (rejects localhost/127.0.0.1)
    ├── core/
    │   ├── driverFactory.js           # Headless Chrome setup, screenshots, execution logs
    │   └── basePage.js                # Shared BasePage POM methods
    ├── pages/
    │   ├── LoginPage.js               # /login Page Object
    │   ├── DashboardPage.js           # / & SidebarComponent Page Objects
    │   ├── PatientsPage.js            # /patients & /patients/register Page Objects
    │   ├── ClinicalWorkflowPages.js   # /upload-cbct, /clinical-data, /biomarkers Page Objects
    │   └── PredictionReportsPages.js  # /prediction, /result, /reports, /history, /analytics, /settings
    ├── tests/
    │   └── liveE2ESuite.js            # 15 live E2E test cases (LIVE-001 to LIVE-015)
    └── reporters/
        ├── reportGenerator.js         # Generates Excel, HTML, and Markdown summary
        ├── testRunner.js              # CLI test runner -> Test Results/
        └── verifyReports.js           # Offline POM & report format check

Test Results/
├── Excel/Automation_Test_Report.xlsx
├── HTML/execution-report.html
├── Screenshots/
├── Logs/selenium-execution.log
└── Summary/summary.md
```

## Required Repository Settings (GitHub)

1. Open **Repository → Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Ensure **Settings → Actions → General → Workflow permissions** grants **Read and write permissions** (or uses the workflow-level `pages: write` and `id-token: write` permissions already declared in `.github/workflows/deploy-and-test.yml`).

## Optional Repository Secrets

Add these under **Repository → Settings → Secrets and variables → Actions** to execute the authenticated clinical E2E flow (`LIVE-010`–`LIVE-015`) against the live site:

- `E2E_TEST_EMAIL` — Verified Firebase account email
- `E2E_TEST_PASSWORD` — Password for `E2E_TEST_EMAIL`

*(If omitted, `LIVE-001`–`LIVE-009` execute against the live GitHub Pages site and `LIVE-010`–`LIVE-015` are recorded as `SKIP`.)*

## Local Execution Guide (Against Live GitHub Pages URL)

```powershell
cd e2e-live-tests
npm install

# Run against live GitHub Pages deployment
$env:BASE_URL="https://rsivathanojreddy.github.io/RegeneraTrack-AI/"
npm test
```

> `env.js` explicitly throws an error if `BASE_URL` points to `localhost` or `127.0.0.1`.

## CI/CD Execution Guide

- Workflow: [deploy-and-test.yml](file:///c:/Users/rsiva/RegeneraTrack-AI/.github/workflows/deploy-and-test.yml)
- On every `push` to `main`/`master` (or manual `workflow_dispatch`):
  1. Builds `frontend/` with `VITE_BASE_PATH=/RegeneraTrack-AI/` and `dist/404.html` fallback.
  2. Deploys `frontend/dist` to GitHub Pages.
  3. Polls the deployed URL until HTTP `200`.
  4. Runs headless Chrome Selenium tests against `BASE_URL`.
  5. Uploads `Test Results/` (`Excel`, `HTML`, `Screenshots`, `Logs`, `Summary/summary.md`) even on failure and publishes `summary.md` to the GitHub Actions Summary.
- On `pull_request`, tests run only if the live deployment URL returns HTTP `200`.
