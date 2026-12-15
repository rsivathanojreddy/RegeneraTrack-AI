# RegeneraTrack AI — Node.js Selenium QA & E2E Test Suite (115 Unique Cases)

Comprehensive Node.js (`selenium-webdriver` + `exceljs`) QA suite covering **UI/UX**, **Functional**, **Unit**, **Validation**, and **Deployable Status** testing across the RegeneraTrack AI web frontend and FastAPI backend, generating a 5-sheet **Excel Analysis Report (`.xlsx`)**.

## Coverage (115 Unique Test Cases)

- **UI/UX (`UIX-001`–`UIX-022`, 22 cases)**: Branding, Desktop (`1440x900`) / Tablet (`768x1024`) / Mobile (`390x844`) responsive overflow, tab highlights, password toggle, Google SSO button, Forgot Password modal, CSS/asset loading, and authenticated page UX.
- **Functional (`FNC-001`–`FNC-038`, 38 cases)**: Complete FastAPI REST workflow (register, JWT login, `/me`, Google SSO, patient CRUD, clinical data, biomarkers, CBCT upload, AI prediction, report generation, analytics, Excel export, settings) + web routing, route guards, and authenticated browser clinical pipeline.
- **Unit (`UNT-001`–`UNT-020`, 20 cases)**: Multimodal fusion scoring, smoking/diabetes/PD/biomarker weights, probability & confidence clamping, bone gain & healing formulas, ID formatting, `computeMetrics()`, PNG generator, backend `bcrypt`/`JWT`/inference Python unit assertions, and suite uniqueness check.
- **Validation (`VAL-001`–`VAL-020`, 20 cases)**: HTML5 constraints, invalid credentials, HTTP `422` schema bounds (email, password length, age `0..120`, name length, mobility `0..3`), `401` missing/forged JWT, `400` duplicate email & invalid `.txt` upload, `403` RBAC audit-logs guard, `404` missing records, and CORS headers.
- **Deployable Status (`DEP-001`–`DEP-015`, 15 cases)**: `frontend/dist`, `npm run build`, `npm run lint` (`0` errors), FastAPI SPA serving, `backend/test_backend.py`, `requirements.txt`/venv, `.env.example`, `Dockerfile`/`docker-compose.yml`, `render.yaml`/`vercel.json`, `firebase.json`/rules, CI workflow, `RegeneraTrack-AI.apk`, Capacitor config, `.gitignore`, and Node QA suites.

## Run

```powershell
cd selenium-tests
npm install
npm test
```

Optional authenticated browser run (executes the remaining 20 Firebase-authenticated web UI cases):
```powershell
$env:SELENIUM_TEST_EMAIL="your-verified-user@hospital.org"
$env:SELENIUM_TEST_PASSWORD="your-password"
npm test
```
