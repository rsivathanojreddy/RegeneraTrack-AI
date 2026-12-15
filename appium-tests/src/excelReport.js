import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ExcelJS from "exceljs";
import { APPIUM_TESTS_DIR, REPORTS_DIR } from "./config.js";

const STYLES = {
  headerFill: { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } },
  subheaderFill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } },
  zebraFill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } },
  statusFills: {
    PASS: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } },
    READY: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } },
    DEPLOYABLE: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } },
    FAIL: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } },
    "NOT DEPLOYABLE": { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } },
    SKIP: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } },
    PARTIAL: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } },
    "DEPLOYABLE (WITH SKIPPED OPTIONAL)": { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } },
  },
  statusFonts: {
    PASS: { name: "Calibri", size: 11, bold: true, color: { argb: "FF166534" } },
    READY: { name: "Calibri", size: 11, bold: true, color: { argb: "FF166534" } },
    DEPLOYABLE: { name: "Calibri", size: 11, bold: true, color: { argb: "FF166534" } },
    FAIL: { name: "Calibri", size: 11, bold: true, color: { argb: "FF991B1B" } },
    "NOT DEPLOYABLE": { name: "Calibri", size: 11, bold: true, color: { argb: "FF991B1B" } },
    SKIP: { name: "Calibri", size: 11, bold: true, color: { argb: "FF92400E" } },
    PARTIAL: { name: "Calibri", size: 11, bold: true, color: { argb: "FF92400E" } },
    "DEPLOYABLE (WITH SKIPPED OPTIONAL)": { name: "Calibri", size: 11, bold: true, color: { argb: "FF92400E" } },
  },
  border: {
    top: { style: "thin", color: { argb: "FFCBD5E1" } },
    left: { style: "thin", color: { argb: "FFCBD5E1" } },
    bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
    right: { style: "thin", color: { argb: "FFCBD5E1" } },
  },
};

export const CATEGORIES = ["UI/UX", "Functional", "Unit", "Validation", "Deployable Status"];

export function computeMetrics(results) {
  const total = results.length;
  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const skipped = results.filter((r) => r.status === "SKIP").length;
  const executed = passed + failed;
  const totalDurationSec = Number(results.reduce((acc, r) => acc + r.durationSec, 0).toFixed(2));
  const avgDurationSec = total ? Number((totalDurationSec / total).toFixed(2)) : 0;
  const passRateAllPct = total ? Number(((passed / total) * 100).toFixed(2)) : 0;
  const passRateExecutedPct = executed ? Number(((passed / executed) * 100).toFixed(2)) : 0;

  const byCategory = {};
  for (const cat of CATEGORIES) {
    const items = results.filter((r) => r.category === cat);
    const cPass = items.filter((i) => i.status === "PASS").length;
    const cFail = items.filter((i) => i.status === "FAIL").length;
    const cSkip = items.filter((i) => i.status === "SKIP").length;
    const cExec = cPass + cFail;
    byCategory[cat] = {
      total: items.length,
      passed: cPass,
      failed: cFail,
      skipped: cSkip,
      executed: cExec,
      passRateExecutedPct: cExec ? Number(((cPass / cExec) * 100).toFixed(2)) : 0,
      durationSec: Number(items.reduce((a, b) => a + b.durationSec, 0).toFixed(2)),
      status: cFail > 0 ? "FAIL" : cSkip === items.length && items.length > 0 ? "SKIP" : cSkip > 0 ? "PARTIAL" : "PASS",
    };
  }

  const deployStats = byCategory["Deployable Status"] || { failed: 0, passed: 0 };
  let deployableStatus = "NOT DEPLOYABLE";
  if (failed === 0 && deployStats.failed === 0 && deployStats.passed > 0) {
    deployableStatus = skipped > 0 ? "DEPLOYABLE (WITH SKIPPED OPTIONAL)" : "DEPLOYABLE";
  }

  let verdict = "SKIP";
  if (failed > 0) verdict = "FAIL";
  else if (skipped > 0 && passed > 0) verdict = "PARTIAL (SKIPPED)";
  else if (passed > 0) verdict = "PASS";

  return {
    total,
    passed,
    failed,
    skipped,
    executed,
    totalDurationSec,
    avgDurationSec,
    passRateAllPct,
    passRateExecutedPct,
    verdict,
    deployableStatus,
    byCategory,
  };
}

function styleHeaderRow(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = STYLES.headerFill;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { horizontal: "center", vertical: "center", wrapText: true };
    cell.border = STYLES.border;
  });
}

function applyStatusStyle(cell, statusKey) {
  cell.alignment = { horizontal: "center", vertical: "center" };
  if (STYLES.statusFills[statusKey]) {
    cell.fill = STYLES.statusFills[statusKey];
    cell.font = STYLES.statusFonts[statusKey];
  }
}

function buildSummarySheet(wb, metrics, metadata) {
  const ws = wb.addWorksheet("Executive Summary");
  ws.mergeCells("A1:G1");
  const titleCell = ws.getCell("A1");
  titleCell.value = metadata.reportTitle || "RegeneraTrack AI — Appium Android QA & Deployable Status Report";
  titleCell.fill = STYLES.headerFill;
  titleCell.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.alignment = { horizontal: "left", vertical: "center", indent: 1 };
  ws.getRow(1).height = 34;

  ws.mergeCells("A3:B3");
  ws.getCell("A3").value = "Android Build & Appium Environment";
  ws.getCell("A3").fill = STYLES.subheaderFill;
  ws.getCell("A3").font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };

  Object.entries(metadata.environment || {}).forEach(([k, v], idx) => {
    const row = ws.getRow(4 + idx);
    const c1 = row.getCell(1);
    const c2 = row.getCell(2);
    c1.value = k;
    c2.value = String(v);
    c1.font = { name: "Calibri", size: 10, bold: true };
    c2.font = { name: "Calibri", size: 10 };
    c1.fill = STYLES.zebraFill;
    c1.border = STYLES.border;
    c2.border = STYLES.border;
  });

  ws.mergeCells("D3:E3");
  ws.getCell("D3").value = "Overall Quality & Deployable Verdict";
  ws.getCell("D3").fill = STYLES.subheaderFill;
  ws.getCell("D3").font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };

  const kpis = [
    ["Deployable Status", metrics.deployableStatus],
    ["Overall Verdict", metrics.verdict],
    ["Total Unique Test Cases", metrics.total],
    ["Passed", metrics.passed],
    ["Failed", metrics.failed],
    ["Skipped", metrics.skipped],
    ["Executed Pass Rate (%)", `${metrics.passRateExecutedPct}%`],
    ["Overall Pass Rate (%)", `${metrics.passRateAllPct}%`],
    ["Total Duration (s)", metrics.totalDurationSec],
  ];
  kpis.forEach(([label, val], idx) => {
    const row = ws.getRow(4 + idx);
    const c1 = row.getCell(4);
    const c2 = row.getCell(5);
    c1.value = label;
    c2.value = val;
    c1.font = { name: "Calibri", size: 10, bold: true };
    c2.font = { name: "Calibri", size: 10 };
    c1.fill = STYLES.zebraFill;
    c1.border = STYLES.border;
    c2.border = STYLES.border;
    c2.alignment = { horizontal: "center", vertical: "center" };
    if (label === "Deployable Status" || label === "Overall Verdict") {
      const styleKey = val === "PARTIAL (SKIPPED)" ? "SKIP" : val;
      applyStatusStyle(c2, styleKey);
    }
  });

  ws.mergeCells("A15:G15");
  ws.getCell("A15").value = "Testing Category Breakdown (UI/UX, Functional, Unit, Validation, Deployable Status)";
  ws.getCell("A15").fill = STYLES.subheaderFill;
  ws.getCell("A15").font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };

  const catHeader = ws.getRow(16);
  ["Category", "Total", "Passed", "Failed", "Skipped", "Executed Pass %", "Status"].forEach((h, idx) => {
    catHeader.getCell(idx + 1).value = h;
  });
  styleHeaderRow(catHeader);

  CATEGORIES.forEach((cat, idx) => {
    const stats = metrics.byCategory[cat];
    const row = ws.getRow(17 + idx);
    [cat, stats.total, stats.passed, stats.failed, stats.skipped, `${stats.passRateExecutedPct}%`, stats.status].forEach(
      (val, colIdx) => {
        const cell = row.getCell(colIdx + 1);
        cell.value = val;
        cell.border = STYLES.border;
        cell.font = { name: "Calibri", size: 10, bold: colIdx === 0 || colIdx === 6 };
        cell.alignment = { horizontal: colIdx === 0 ? "left" : "center", vertical: "center" };
        if (colIdx === 6) applyStatusStyle(cell, stats.status);
      }
    );
  });

  ws.columns = [
    { width: 28 },
    { width: 44 },
    { width: 4 },
    { width: 28 },
    { width: 32 },
    { width: 18 },
    { width: 16 },
  ];
}

function buildResultsSheet(wb, results, baseDir) {
  const ws = wb.addWorksheet("All Test Cases (100+)", { views: [{ state: "frozen", ySplit: 1 }] });
  const headers = [
    "Test ID",
    "Category",
    "Module",
    "Screen / Context",
    "Test Case Name",
    "Priority",
    "Context",
    "Status",
    "Duration (s)",
    "Preconditions",
    "Steps Executed",
    "Expected Result",
    "Actual Result",
    "Screenshot",
    "Error Details",
    "Timestamp",
  ];
  styleHeaderRow(ws.addRow(headers));
  ws.autoFilter = { from: "A1", to: `P${Math.max(2, results.length + 1)}` };

  results.forEach((r, idx) => {
    const row = ws.addRow([
      r.testId,
      r.category,
      r.module,
      r.screen,
      r.testName,
      r.priority || "High",
      r.context || "WEBVIEW",
      r.status,
      Number(r.durationSec.toFixed(2)),
      r.preconditions,
      r.steps,
      r.expectedResult,
      r.actualResult,
      r.screenshotPath || "N/A",
      r.errorDetails || "",
      r.timestamp,
    ]);
    row.height = 32;
    row.eachCell((cell, colNumber) => {
      cell.border = STYLES.border;
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { vertical: "top", wrapText: true };
      if (idx % 2 === 1) cell.fill = STYLES.zebraFill;
      if (colNumber === 8) applyStatusStyle(cell, r.status);
      if (colNumber === 14 && r.screenshotPath) {
        const absShot = path.resolve(baseDir, r.screenshotPath);
        if (fs.existsSync(absShot)) {
          cell.value = { text: r.screenshotPath, hyperlink: pathToFileURL(absShot).href };
          cell.font = { name: "Calibri", size: 10, underline: true, color: { argb: "FF2563EB" } };
        }
      }
    });
  });

  const widths = [14, 18, 22, 24, 36, 11, 13, 10, 13, 28, 38, 34, 36, 28, 34, 22];
  ws.columns = widths.map((w) => ({ width: w }));
}

function buildModuleSheet(wb, results) {
  const ws = wb.addWorksheet("Category & Module Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  const headers = [
    "Category",
    "Module",
    "Total Tests",
    "Passed",
    "Failed",
    "Skipped",
    "Executed Pass Rate (%)",
    "Total Duration (s)",
    "Avg Duration (s)",
    "Health",
  ];
  styleHeaderRow(ws.addRow(headers));

  const grouped = new Map();
  for (const r of results) {
    const key = `${r.category}|||${r.module}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(r);
  }

  for (const [key, items] of grouped.entries()) {
    const [category, moduleName] = key.split("|||");
    const total = items.length;
    const passed = items.filter((i) => i.status === "PASS").length;
    const failed = items.filter((i) => i.status === "FAIL").length;
    const skipped = items.filter((i) => i.status === "SKIP").length;
    const executed = passed + failed;
    const passRate = executed ? Number(((passed / executed) * 100).toFixed(2)) : 0;
    const totalDur = Number(items.reduce((a, b) => a + b.durationSec, 0).toFixed(2));
    const avgDur = total ? Number((totalDur / total).toFixed(2)) : 0;
    const health = failed > 0 ? "FAIL" : skipped === total ? "SKIP" : skipped > 0 ? "PARTIAL" : "PASS";

    const row = ws.addRow([category, moduleName, total, passed, failed, skipped, `${passRate}%`, totalDur, avgDur, health]);
    row.eachCell((cell, colNumber) => {
      cell.border = STYLES.border;
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { horizontal: colNumber <= 2 ? "left" : "center", vertical: "center" };
      if (colNumber === 10) applyStatusStyle(cell, health);
    });
  }

  const widths = [20, 26, 12, 10, 10, 10, 20, 18, 16, 12];
  ws.columns = widths.map((w) => ({ width: w }));
}

function buildDeployableSheet(wb, results) {
  const ws = wb.addWorksheet("Deployable Status", { views: [{ state: "frozen", ySplit: 1 }] });
  const headers = ["Check ID", "Area / Artifact", "Requirement", "Readiness", "Observed Evidence", "Duration (s)"];
  styleHeaderRow(ws.addRow(headers));

  const deployCases = results.filter((r) => r.category === "Deployable Status");
  deployCases.forEach((r) => {
    const readiness = r.status === "PASS" ? "READY" : r.status === "SKIP" ? "SKIP" : "FAIL";
    const row = ws.addRow([r.testId, r.module, r.testName, readiness, r.actualResult, Number(r.durationSec.toFixed(2))]);
    row.height = 30;
    row.eachCell((cell, colNumber) => {
      cell.border = STYLES.border;
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { vertical: "center", wrapText: true };
      if (colNumber === 4) applyStatusStyle(cell, readiness);
    });
  });

  const widths = [14, 24, 38, 12, 54, 14];
  ws.columns = widths.map((w) => ({ width: w }));
}

function buildTimingSheet(wb, results) {
  const ws = wb.addWorksheet("Execution Timing", { views: [{ state: "frozen", ySplit: 1 }] });
  const headers = [
    "Seq #",
    "Test ID",
    "Category",
    "Module",
    "Status",
    "Duration (s)",
    "Cumulative Time (s)",
    "Latency Rating",
  ];
  styleHeaderRow(ws.addRow(headers));

  let cumulative = 0;
  results.forEach((r, idx) => {
    cumulative = Number((cumulative + r.durationSec).toFixed(2));
    const rating = r.durationSec < 1 ? "Instant (<1s)" : r.durationSec <= 3 ? "Normal (1-3s)" : "Slow (>3s)";
    const row = ws.addRow([
      idx + 1,
      r.testId,
      r.category,
      r.module,
      r.status,
      Number(r.durationSec.toFixed(2)),
      cumulative,
      rating,
    ]);
    row.eachCell((cell, colNumber) => {
      cell.border = STYLES.border;
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { horizontal: "center", vertical: "center" };
      if (colNumber === 5) applyStatusStyle(cell, r.status);
    });
  });

  const widths = [9, 14, 18, 24, 11, 14, 20, 18];
  ws.columns = widths.map((w) => ({ width: w }));
}

export async function generateExcelAnalysisReport({
  results,
  metadata,
  reportsDir = REPORTS_DIR,
  baseDir = APPIUM_TESTS_DIR,
  filenamePrefix = "RegeneraTrack_Appium_Mobile_QA_Analysis",
}) {
  fs.mkdirSync(reportsDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const xlsxPath = path.join(reportsDir, `${filenamePrefix}_${stamp}.xlsx`);
  const jsonPath = path.join(reportsDir, `${filenamePrefix}_${stamp}.json`);

  const metrics = computeMetrics(results);
  const wb = new ExcelJS.Workbook();
  wb.creator = "RegeneraTrack AI Appium QA Automation";
  wb.created = new Date();

  buildSummarySheet(wb, metrics, metadata);
  buildResultsSheet(wb, results, baseDir);
  buildModuleSheet(wb, results);
  buildDeployableSheet(wb, results);
  buildTimingSheet(wb, results);

  await wb.xlsx.writeFile(xlsxPath);
  fs.writeFileSync(
    jsonPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), metadata, summary: metrics, results }, null, 2),
    "utf-8"
  );

  return { xlsxPath, jsonPath, summary: metrics };
}
