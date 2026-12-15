# RegeneraTrack AI — Baseline / Concurrent Load Testing Suite

Node.js concurrent load test suite simulating **100 virtual users continuously for 60 seconds** across RegeneraTrack AI FastAPI endpoints, reporting **Requests per Second (RPS)**, **Average / Min / Max / P50 / P95 / P99 Response Times**, error rates, per-endpoint breakdown, and a 4-sheet **Excel Analysis Report (`.xlsx`)**.

## Setup & Run

```powershell
cd load-tests
npm install

# Run standard baseline test (100 virtual users for 60 seconds)
npm test

# Run quick smoke load test (20 virtual users for 10 seconds)
npm run test:quick
```

Override defaults via flags (`--users=100 --duration=60 --url=http://127.0.0.1:8000`) or environment variables (`LOAD_VIRTUAL_USERS`, `LOAD_DURATION_SEC`, `LOAD_BASE_URL`).
