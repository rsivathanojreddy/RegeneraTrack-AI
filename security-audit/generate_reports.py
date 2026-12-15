"""Generates Markdown & 4-Sheet Excel Security Reports into 'Vulnerability Test Results/'."""

from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime
import json
import os
from pathlib import Path
import sys
from typing import Any, Dict, List

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from api_discover import discover_endpoints
from detect_stack import detect_backend_stack
from sast_dast_scan import run_dependency_audit, run_dast_checks, run_sast_checks


HEADER_FILL = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
SUB_FILL = PatternFill(start_color="DBEAFE", end_color="DBEAFE", fill_type="solid")
ZEBRA_FILL = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
SEV_FILLS = {
    "Critical": PatternFill(start_color="FEE2E2", end_color="FEE2E2", fill_type="solid"),
    "High": PatternFill(start_color="FFEDD5", end_color="FFEDD5", fill_type="solid"),
    "Medium": PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid"),
    "Low": PatternFill(start_color="DCFCE7", end_color="DCFCE7", fill_type="solid"),
}
SEV_FONTS = {
    "Critical": Font(name="Calibri", size=11, bold=True, color="991B1B"),
    "High": Font(name="Calibri", size=11, bold=True, color="9A3412"),
    "Medium": Font(name="Calibri", size=11, bold=True, color="92400E"),
    "Low": Font(name="Calibri", size=11, bold=True, color="166534"),
}
THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)


def compute_score(findings: List[Dict[str, Any]]) -> int:
    weights = {"Critical": 12, "High": 5, "Medium": 2, "Low": 1}
    penalty = sum(weights.get(f["severity"], 1) for f in findings)
    return max(0, 100 - penalty)


def _style_header(ws, count: int) -> None:
    ws.row_dimensions[1].height = 24
    for c in range(1, count + 1):
        cell = ws.cell(row=1, column=c)
        cell.fill = HEADER_FILL
        cell.font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = THIN_BORDER


def write_excel_workbook(
    out_path: Path,
    findings: List[Dict[str, Any]],
    endpoints: List[Dict[str, str]],
    deps: List[Dict[str, str]],
    counts: Counter,
    score: int,
    stack: Dict[str, Any],
) -> None:
    """Create Excel workbook with the 4 required sheets."""
    wb = Workbook()

    # Sheet 1: Security Findings
    ws1 = wb.active
    ws1.title = "Security Findings"
    f_headers = [
        "Finding ID", "Severity", "Vulnerability Type", "Source", "File Path",
        "Endpoint", "Description", "Exploitation Scenario", "Impact", "Recommended Fix",
    ]
    ws1.append(f_headers)
    _style_header(ws1, len(f_headers))
    ws1.freeze_panes = "A2"
    ws1.auto_filter.ref = f"A1:J{max(2, len(findings) + 1)}"

    for r_idx, f in enumerate(findings, start=2):
        ws1.append([
            f["id"], f["severity"], f["vulnerability_type"], f.get("source", "SAST"),
            f["file_path"], f["endpoint"], f["description"], f["exploitation_scenario"],
            f["impact"], f["recommended_fix"],
        ])
        ws1.row_dimensions[r_idx].height = 48
        for c_idx in range(1, len(f_headers) + 1):
            cell = ws1.cell(row=r_idx, column=c_idx)
            cell.border = THIN_BORDER
            cell.font = Font(name="Calibri", size=10)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if r_idx % 2 == 0:
                cell.fill = ZEBRA_FILL
            if c_idx == 2 and f["severity"] in SEV_FILLS:
                cell.fill = SEV_FILLS[f["severity"]]
                cell.font = SEV_FONTS[f["severity"]]
                cell.alignment = Alignment(horizontal="center", vertical="center")

    for i, w in enumerate([12, 12, 30, 10, 28, 28, 42, 42, 34, 44], start=1):
        ws1.column_dimensions[get_column_letter(i)].width = w

    # Sheet 2: Endpoint Inventory
    ws2 = wb.create_sheet(title="Endpoint Inventory")
    e_headers = ["Endpoint", "HTTP Method", "Authentication Required", "Expected Roles", "Controller/File Path"]
    ws2.append(e_headers)
    _style_header(ws2, len(e_headers))
    ws2.freeze_panes = "A2"
    ws2.auto_filter.ref = f"A1:E{max(2, len(endpoints) + 1)}"

    for r_idx, ep in enumerate(endpoints, start=2):
        ws2.append([
            ep["Endpoint"], ep["HTTP Method"], ep["Authentication Required"],
            ep["Expected Roles"], ep["Controller/File Path"],
        ])
        for c_idx in range(1, len(e_headers) + 1):
            cell = ws2.cell(row=r_idx, column=c_idx)
            cell.border = THIN_BORDER
            cell.font = Font(name="Calibri", size=10)
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            if r_idx % 2 == 0:
                cell.fill = ZEBRA_FILL

    for i, w in enumerate([34, 15, 24, 38, 34], start=1):
        ws2.column_dimensions[get_column_letter(i)].width = w

    # Sheet 3: Dependency Vulnerabilities
    ws3 = wb.create_sheet(title="Dependency Vulnerabilities")
    d_headers = ["Ecosystem", "Package", "Installed / Range", "Severity", "Advisory / Details", "Fix Available"]
    ws3.append(d_headers)
    _style_header(ws3, len(d_headers))
    ws3.freeze_panes = "A2"

    for r_idx, d in enumerate(deps, start=2):
        ws3.append([
            d["ecosystem"], d["package"], d["installed_range"],
            d["severity"], d["advisory"], d["fix_available"],
        ])
        ws3.row_dimensions[r_idx].height = 34
        for c_idx in range(1, len(d_headers) + 1):
            cell = ws3.cell(row=r_idx, column=c_idx)
            cell.border = THIN_BORDER
            cell.font = Font(name="Calibri", size=10)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if c_idx == 4 and d["severity"] in SEV_FILLS:
                cell.fill = SEV_FILLS[d["severity"]]
                cell.font = SEV_FONTS[d["severity"]]
                cell.alignment = Alignment(horizontal="center", vertical="center")

    for i, w in enumerate([16, 26, 28, 12, 54, 30], start=1):
        ws3.column_dimensions[get_column_letter(i)].width = w

    # Sheet 4: Risk Summary
    ws4 = wb.create_sheet(title="Risk Summary")
    ws4.merge_cells("A1:D1")
    ws4["A1"] = "RegeneraTrack AI — Security Risk Summary"
    ws4["A1"].fill = HEADER_FILL
    ws4["A1"].font = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
    ws4.row_dimensions[1].height = 30

    ws4.append(["Severity", "Findings Count", "Weight", "Status"])
    _style_header(ws4, 4)
    for idx, (sev, wt) in enumerate([("Critical", 12), ("High", 5), ("Medium", 2), ("Low", 1)], start=3):
        cnt = counts.get(sev, 0)
        status = "ACTION REQUIRED" if (sev == "Critical" and cnt > 0) else ("REVIEW" if cnt > 0 else "CLEAR")
        ws4.append([sev, cnt, wt, status])
        for c_idx in range(1, 5):
            cell = ws4.cell(row=idx, column=c_idx)
            cell.border = THIN_BORDER
            cell.alignment = Alignment(horizontal="center", vertical="center")
            if c_idx == 1 and sev in SEV_FILLS:
                cell.fill = SEV_FILLS[sev]
                cell.font = SEV_FONTS[sev]

    ws4.append([])
    ws4.append(["Overall Security Score", f"{score} / 100", "Detected Stack", f"{stack['language']} ({stack['framework']})"])
    ws4.append(["Total API Endpoints", len(endpoints), "Dependency Advisories", len(deps)])
    for i, w in enumerate([24, 18, 24, 34], start=1):
        ws4.column_dimensions[get_column_letter(i)].width = w

    wb.save(out_path)


def generate_all(repo_root: Path, target_url: str | None) -> Dict[str, Any]:
    out_dir = repo_root / "Vulnerability Test Results"
    out_dir.mkdir(parents=True, exist_ok=True)

    stack = detect_backend_stack(repo_root)
    endpoints = discover_endpoints(repo_root)
    findings = run_sast_checks(repo_root)
    dast = run_dast_checks(target_url)
    dep_audit = run_dependency_audit(repo_root)

    # Order findings by severity
    order = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    findings.sort(key=lambda x: (order.get(x["severity"], 9), x["id"]))

    counts = Counter(f["severity"] for f in findings)
    score = compute_score(findings)
    top3 = findings[:3]
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # 1. executive-summary.md
    exec_md = [
        "# Executive Summary",
        "",
        f"**Target Application:** RegeneraTrack AI (`{stack['language']} / {stack['framework']}`)",
        f"**Assessment Date:** {now_str}",
        "",
        "## Total Findings",
        "",
        f"- **Critical:** {counts.get('Critical', 0)}",
        f"- **High:** {counts.get('High', 0)}",
        f"- **Medium:** {counts.get('Medium', 0)}",
        f"- **Low:** {counts.get('Low', 0)}",
        "",
        "## Most Critical Risks",
        "",
    ]
    for i, f in enumerate(top3, start=1):
        exec_md.append(f"{i}. **[{f['severity']}] {f['vulnerability_type']}** (`{f['file_path']}`) — {f['description']}")
    exec_md.extend([
        "",
        "## Overall Security Score",
        "",
        f"**{score} / 100**",
        "",
    ])
    (out_dir / "executive-summary.md").write_text("\n".join(exec_md), encoding="utf-8")

    # 2. security-review.md
    rev = [
        "# Security Assessment Report — RegeneraTrack AI",
        "",
        f"**Generated:** {now_str}",
        "",
        "## Phase 1 — Backend Discovery & Inventory",
        "",
        "| Attribute | Detected Configuration |",
        "|---|---|",
        f"| Language | {stack['language']} |",
        f"| Framework | {stack['framework']} |",
        f"| API Architecture | {stack['api_architecture']} |",
        f"| Authentication | {', '.join(stack['authentication_mechanism']) or 'None detected'} |",
        f"| Authorization Model | {', '.join(stack['authorization_model']) or 'None detected'} |",
        f"| Database Technology | {', '.join(stack['database_technology']) or 'None detected'} |",
        f"| ORM Usage | {', '.join(stack['orm_usage']) or 'None detected'} |",
        f"| API Documentation | {', '.join(stack['api_documentation']) or 'None detected'} |",
        f"| Middleware | {', '.join(stack['middleware']) or 'None detected'} |",
        f"| File Upload | {', '.join(stack['file_upload_functionality']) or 'None detected'} |",
        f"| Session Handling | {', '.join(stack['session_handling']) or 'Stateless'} |",
        f"| Third-Party Integrations | {', '.join(stack['third_party_integrations']) or 'None'} |",
        "",
        "## Phase 2 — API Inventory",
        "",
        "| Endpoint | HTTP Method | Authentication Required | Expected Roles | Controller/File Path |",
        "|---|---|---|---|---|",
    ]
    for ep in endpoints:
        rev.append(
            f"| `{ep['Endpoint']}` | {ep['HTTP Method']} | {ep['Authentication Required']} | {ep['Expected Roles']} | `{ep['Controller/File Path']}` |"
        )

    rev.extend(["", "## Phase 3 & 4 — SAST & Non-Destructive DAST Findings", ""])
    if dast:
        rev.extend([
            "### Live Non-Destructive DAST Checks",
            "",
            "| Check | HTTP Status | Observed Result | Detail |",
            "|---|---:|---|---|",
        ])
        for c in dast:
            rev.append(f"| {c['name']} | {c['status']} | {c['result']} | {c['detail']} |")
        rev.append("")

    for f in findings:
        rev.extend([
            f"### {f['id']} — {f['vulnerability_type']}",
            f"- **Severity:** {f['severity']}",
            f"- **Vulnerability Type:** {f['vulnerability_type']}",
            f"- **File Path:** `{f['file_path']}`",
            f"- **Endpoint:** `{f['endpoint']}`",
            f"- **Description:** {f['description']}",
            f"- **Exploitation Scenario:** {f['exploitation_scenario']}",
            f"- **Impact:** {f['impact']}",
            f"- **Recommended Fix:** {f['recommended_fix']}",
            "",
        ])

    (out_dir / "security-review.md").write_text("\n".join(rev), encoding="utf-8")

    # 3. dependency-report.md
    dep_md = [
        "# Dependency & Supply-Chain Security Report",
        "",
        f"**Generated:** {now_str}",
        "",
        "## Scanner Status",
        "",
        "| Scanner / Tool | Status |",
        "|---|---|",
    ]
    for k, v in dep_audit["tool_status"].items():
        dep_md.append(f"| `{k}` | {v} |")

    dep_md.extend([
        "",
        "## Identified Dependency Advisories",
        "",
        "| Ecosystem | Package | Range / Version | Severity | Advisory | Recommended Fix |",
        "|---|---|---|---|---|---|",
    ])
    for d in dep_audit["vulnerabilities"]:
        dep_md.append(
            f"| {d['ecosystem']} | `{d['package']}` | `{d['installed_range']}` | **{d['severity']}** | {d['advisory'].replace('|', '/')} | {d['fix_available']} |"
        )
    dep_md.append("")
    (out_dir / "dependency-report.md").write_text("\n".join(dep_md), encoding="utf-8")

    # 4 & 5. Excel Workbooks (endpoint-inventory.xlsx & findings.xlsx)
    write_excel_workbook(
        out_dir / "endpoint-inventory.xlsx",
        findings,
        endpoints,
        dep_audit["vulnerabilities"],
        counts,
        score,
        stack,
    )
    write_excel_workbook(
        out_dir / "findings.xlsx",
        findings,
        endpoints,
        dep_audit["vulnerabilities"],
        counts,
        score,
        stack,
    )

    return {
        "counts": dict(counts),
        "score": score,
        "endpoint_count": len(endpoints),
        "dependency_advisories": len(dep_audit["vulnerabilities"]),
        "output_dir": str(out_dir),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Run framework-agnostic security audit and generate reports.")
    parser.add_argument("--target-url", default=os.getenv("TARGET_API_URL", ""), help="Optional live API base URL for non-destructive DAST")
    parser.add_argument("--fail-on-critical", action="store_true", help="Exit 1 only if Critical findings exist")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    summary = generate_all(repo_root, args.target_url or None)
    print(json.dumps(summary, indent=2))

    if args.fail_on_critical and summary["counts"].get("Critical", 0) > 0:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
