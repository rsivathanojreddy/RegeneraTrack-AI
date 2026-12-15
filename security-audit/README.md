# Framework-Agnostic Security Assessment & DevSecOps Scanner

Portable security scanning and reporting toolkit that automatically detects the backend framework (FastAPI, Django, Flask, Express, NestJS, Spring Boot, Go, Rails, ASP.NET, Laravel), inventories APIs, executes SAST & non-destructive DAST checks, audits dependencies, and generates student/enterprise-friendly reports in `Vulnerability Test Results/`.

## Generated Outputs (`Vulnerability Test Results/`)

- `security-review.md` — Backend Discovery, API Inventory, DAST & SAST Findings with Remediation
- `executive-summary.md` — Severity totals, Top 3 Critical Risks, and `/100` Security Score
- `dependency-report.md` — Scanner status and package CVE / supply-chain advisories
- `endpoint-inventory.xlsx` & `findings.xlsx` — 4-sheet Excel workbooks (`Security Findings`, `Endpoint Inventory`, `Dependency Vulnerabilities`, `Risk Summary`)

## Run Locally

```powershell
# Static + Dependency Audit only
python security-audit/generate_reports.py

# Include non-destructive live API DAST probes
python security-audit/generate_reports.py --target-url http://127.0.0.1:8000

# Gate CI only on Critical vulnerabilities
python security-audit/generate_reports.py --fail-on-critical
```

## Requirements

- Python 3.10+ with `openpyxl` (`backend/venv` already includes `openpyxl`)
- Optional local CLI scanners: `semgrep`, `trivy`, `gitleaks`, `pip-audit`, `npm` (automatically executed in `.github/workflows/security-review.yml`).
