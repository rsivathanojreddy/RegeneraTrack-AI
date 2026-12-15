import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { EXCEL_DIR, HTML_DIR, SUMMARY_DIR } from "../config/env.js";

const FILLS = {
  header: { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } },
  sub: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } },
  zebra: { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } },
  PASS: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } },
  FAIL: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } },
  SKIP: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } },
};

const FONTS = {
  PASS: { name: "Calibri", size: 11, bold: true, color: { argb: "FF166534" } },
  FAIL: { name: "Calibri", size: 11, bold: true, color: { argb: "FF991B1B" } },
  SKIP: { name: "Calibri", size: 11, bold: true, color: { argb: "FF92400E" } },
};

const BORDER = {
  top: { style: "thin", color: { argb: "FFCBD5E1" } },
  left: { style: "thin", color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
  right: { style: "thin", color: { argb: "FFCBD5E1" } },
};

export function computeSummary(results, baseUrl) {
  const total = results.length;
  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const skipped = results.filter((r) => r.status === "SKIP").length;
  const executed = passed + failed;
  const passPctAll = total ? Number(((passed / total) * 100).toFixed(2)) : 0;
  const passPctExecuted = executed ? Number(((passed / executed) * 100).toFixed(2)) : 0;
  const totalDurationSec = Number(results.reduce((a, b) => a + b.durationSec, 0).toFixed(2));
  const failedTests = results.filter((r) => r.status === "FAIL");

  return {
    baseUrl,
    total,
    passed,
    failed,
    skipped,
    executed,
    passPctAll,
    passPctExecuted,
    totalDurationSec,
    failedTests,
    generatedAt: new Date().toISOString(),
  };
}

async function writeExcelReport(results, summary, excelDir = EXCEL_DIR) {
  fs.mkdirSync(excelDir, { recursive: true });
  const outPath = path.join(excelDir, "Automation_Test_Report.xlsx");

  const wb = new ExcelJS.Workbook();
  wb.creator = "RegeneraTrack AI Live GitHub Pages QA";
  wb.created = new Date();

  const ws1 = wb.addWorksheet("Executive Summary");
  ws1.mergeCells("A1:D1");
  ws1.getCell("A1").value = "RegeneraTrack AI — Live GitHub Pages E2E Test Report";
  ws1.getCell("A1").fill = FILLS.header;
  ws1.getCell("A1").font = { name: "Calibri", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  ws1.getRow(1).height = 30;

  const kpis = [
    ["Deployment URL", summary.baseUrl],
    ["Generated At", summary.generatedAt],
    ["Total Tests", summary.total],
    ["Passed", summary.passed],
    ["Failed", summary.failed],
    ["Skipped", summary.skipped],
    ["Executed Pass Percentage", `${summary.passPctExecuted}%`],
    ["Overall Pass Percentage", `${summary.passPctAll}%`],
    ["Total Duration (s)", summary.totalDurationSec],
  ];
  kpis.forEach(([k, v], idx) => {
    const row = ws1.getRow(3 + idx);
    row.getCell(1).value = k;
    row.getCell(2).value = v;
    row.getCell(1).font = { name: "Calibri", size: 10, bold: true };
    row.getCell(2).font = { name: "Calibri", size: 10 };
    row.getCell(1).fill = FILLS.zebra;
    row.getCell(1).border = BORDER;
    row.getCell(2).border = BORDER;
  });
  ws1.columns = [{ width: 28 }, { width: 58 }, { width: 14 }, { width: 14 }];

  const ws2 = wb.addWorksheet("Test Execution Details", { views: [{ state: "frozen", ySplit: 1 }] });
  const headers = ["Test ID", "Module", "Screen / Route", "Test Name", "Status", "Duration (s)", "Observed Result", "Screenshot", "Error Details", "Timestamp"];
  const hRow = ws2.addRow(headers);
  hRow.height = 24;
  hRow.eachCell((cell) => {
    cell.fill = FILLS.header;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { horizontal: "center", vertical: "center" };
    cell.border = BORDER;
  });

  results.forEach((r, idx) => {
    const row = ws2.addRow([
      r.testId, r.module, r.screen, r.testName, r.status,
      r.durationSec, r.actualResult, r.screenshotPath || "N/A", r.errorDetails || "", r.timestamp,
    ]);
    row.height = 30;
    row.eachCell((cell, col) => {
      cell.border = BORDER;
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { vertical: "top", wrapText: true };
      if (idx % 2 === 1) cell.fill = FILLS.zebra;
      if (col === 5 && FILLS[r.status]) {
        cell.fill = FILLS[r.status];
        cell.font = FONTS[r.status];
        cell.alignment = { horizontal: "center", vertical: "center" };
      }
    });
  });
  ws2.columns = [12, 20, 24, 38, 10, 13, 40, 28, 36, 22].map((w) => ({ width: w }));

  await wb.xlsx.writeFile(outPath);
  return outPath;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function writeHtmlReport(results, summary, htmlDir = HTML_DIR) {
  fs.mkdirSync(htmlDir, { recursive: true });
  const outPath = path.join(htmlDir, "execution-report.html");
  const rowsHtml = results
    .map((r) => {
      const badgeClass = r.status === "PASS" ? "pass" : r.status === "FAIL" ? "fail" : "skip";
      return `<tr>
        <td><code>${escapeHtml(r.testId)}</code></td>
        <td>${escapeHtml(r.module)}</td>
        <td>${escapeHtml(r.screen)}</td>
        <td>${escapeHtml(r.testName)}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(r.status)}</span></td>
        <td>${r.durationSec}s</td>
        <td>${escapeHtml(r.actualResult)}</td>
        <td>${escapeHtml(r.screenshotPath || "N/A")}</td>
      </tr>`;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>RegeneraTrack AI — Live GitHub Pages E2E Execution Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 32px; background: #f8fafc; color: #0f172a; }
    h1 { color: #1e3a8a; margin-bottom: 4px; }
    .meta { color: #475569; margin-bottom: 24px; font-size: 14px; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 24px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; }
    .card .label { font-size: 12px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .card .val { font-size: 24px; font-weight: 800; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e2e8f0; font-size: 13px; }
    th, td { border: 1px solid #e2e8f0; padding: 10px; text-align: left; vertical-align: top; }
    th { background: #1e3a8a; color: #fff; }
    tr:nth-child(even) { background: #f8fafc; }
    .badge { padding: 3px 8px; border-radius: 999px; font-weight: 700; font-size: 11px; }
    .pass { background: #dcfce7; color: #166534; }
    .fail { background: #fee2e2; color: #991b1b; }
    .skip { background: #fef3c7; color: #92400e; }
  </style>
</head>
<body>
  <h1>RegeneraTrack AI — Live GitHub Pages E2E Test Report</h1>
  <div class="meta">Deployment URL: <a href="${escapeHtml(summary.baseUrl)}">${escapeHtml(summary.baseUrl)}</a> | Generated: ${escapeHtml(summary.generatedAt)}</div>
  <div class="kpis">
    <div class="card"><div class="label">Total Tests</div><div class="val">${summary.total}</div></div>
    <div class="card"><div class="label">Passed</div><div class="val" style="color:#166534">${summary.passed}</div></div>
    <div class="card"><div class="label">Failed</div><div class="val" style="color:#991b1b">${summary.failed}</div></div>
    <div class="card"><div class="label">Skipped</div><div class="val" style="color:#92400e">${summary.skipped}</div></div>
    <div class="card"><div class="label">Executed Pass %</div><div class="val">${summary.passPctExecuted}%</div></div>
    <div class="card"><div class="label">Duration</div><div class="val">${summary.totalDurationSec}s</div></div>
  </div>
  <table>
    <thead>
      <tr><th>ID</th><th>Module</th><th>Screen</th><th>Test Name</th><th>Status</th><th>Duration</th><th>Observed Result</th><th>Screenshot</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

  fs.writeFileSync(outPath, html, "utf-8");
  return outPath;
}

function writeSummaryMarkdown(summary, summaryDir = SUMMARY_DIR) {
  fs.mkdirSync(summaryDir, { recursive: true });
  const outPath = path.join(summaryDir, "summary.md");
  const lines = [
    "# Live GitHub Pages E2E Test Summary",
    "",
    "Deployment URL:",
    summary.baseUrl,
    `Total Tests: ${summary.total}`,
    `Passed: ${summary.passed}`,
    `Failed: ${summary.failed}`,
    `Skipped: ${summary.skipped}`,
    `Pass Percentage: ${summary.passPctExecuted}% (Overall: ${summary.passPctAll}%)`,
    "",
    "Failed Tests:",
  ];
  if (summary.failedTests.length === 0) {
    lines.push("- None");
  } else {
    for (const f of summary.failedTests) {
      lines.push(`- ${f.testId} — ${f.testName}`);
      lines.push(`  - Failure Reason: ${f.actualResult}`);
    }
  }
  lines.push("");
  fs.writeFileSync(outPath, lines.join("\n"), "utf-8");
  return outPath;
}

export async function generateAllLiveReports(results, baseUrl, dirs = {}) {
  const summary = computeSummary(results, baseUrl);
  const excelPath = await writeExcelReport(results, summary, dirs.excelDir);
  const htmlPath = writeHtmlReport(results, summary, dirs.htmlDir);
  const summaryPath = writeSummaryMarkdown(summary, dirs.summaryDir);
  return { summary, excelPath, htmlPath, summaryPath };
}
