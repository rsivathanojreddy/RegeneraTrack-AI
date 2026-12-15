import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const LOAD_TESTS_DIR = path.resolve(__dirname, "..");
export const REPORTS_DIR = path.join(LOAD_TESTS_DIR, "reports");

const STYLES = {
  headerFill: { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } },
  subheaderFill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } },
  zebraFill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } },
  statusFills: {
    PASS: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } },
    WARN: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } },
    FAIL: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } },
  },
  statusFonts: {
    PASS: { name: "Calibri", size: 11, bold: true, color: { argb: "FF166534" } },
    WARN: { name: "Calibri", size: 11, bold: true, color: { argb: "FF92400E" } },
    FAIL: { name: "Calibri", size: 11, bold: true, color: { argb: "FF991B1B" } },
  },
  border: {
    top: { style: "thin", color: { argb: "FFCBD5E1" } },
    left: { style: "thin", color: { argb: "FFCBD5E1" } },
    bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
    right: { style: "thin", color: { argb: "FFCBD5E1" } },
  },
};

function styleHeaderRow(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = STYLES.headerFill;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { horizontal: "center", vertical: "center", wrapText: true };
    cell.border = STYLES.border;
  });
}

function applyStatusStyle(cell, key) {
  cell.alignment = { horizontal: "center", vertical: "center" };
  if (STYLES.statusFills[key]) {
    cell.fill = STYLES.statusFills[key];
    cell.font = STYLES.statusFonts[key];
  }
}

export async function generateLoadExcelReport(reportData) {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const xlsxPath = path.join(REPORTS_DIR, `RegeneraTrack_Baseline_Load_Test_${stamp}.xlsx`);
  const jsonPath = path.join(REPORTS_DIR, `RegeneraTrack_Baseline_Load_Test_${stamp}.json`);

  const wb = new ExcelJS.Workbook();
  wb.creator = "RegeneraTrack AI Load Testing Suite";
  wb.created = new Date();

  // Sheet 1: Baseline Load Summary
  const s1 = wb.addWorksheet("Baseline Load Summary");
  s1.mergeCells("A1:E1");
  const title = s1.getCell("A1");
  title.value = "RegeneraTrack AI — Baseline / Concurrent Load Test Analysis Report";
  title.fill = STYLES.headerFill;
  title.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FFFFFFFF" } };
  title.alignment = { horizontal: "left", vertical: "center", indent: 1 };
  s1.getRow(1).height = 34;

  s1.mergeCells("A3:B3");
  s1.getCell("A3").value = "Load Test Configuration";
  s1.getCell("A3").fill = STYLES.subheaderFill;
  s1.getCell("A3").font = { name: "Calibri", size: 11, bold: true };

  const cfgRows = [
    ["Generated At", reportData.generatedAt],
    ["Target Base URL", reportData.config.baseUrl],
    ["Virtual Users (Concurrency)", reportData.config.virtualUsers],
    ["Planned Duration (s)", reportData.config.durationSec],
    ["Actual Elapsed Duration (s)", reportData.summary.elapsedSec],
    ["Endpoint Workload Mix", "Health, Patients, Analytics, Settings, Predictions, Reports"],
  ];
  cfgRows.forEach(([k, v], idx) => {
    const row = s1.getRow(4 + idx);
    row.getCell(1).value = k;
    row.getCell(2).value = v;
    row.getCell(1).font = { name: "Calibri", size: 10, bold: true };
    row.getCell(2).font = { name: "Calibri", size: 10 };
    row.getCell(1).fill = STYLES.zebraFill;
    row.getCell(1).border = STYLES.border;
    row.getCell(2).border = STYLES.border;
  });

  s1.mergeCells("D3:E3");
  s1.getCell("D3").value = "Throughput & Response Time KPIs";
  s1.getCell("D3").fill = STYLES.subheaderFill;
  s1.getCell("D3").font = { name: "Calibri", size: 11, bold: true };

  const kpis = [
    ["Baseline SLA Verdict", reportData.summary.verdict],
    ["Total Requests Sent", reportData.summary.totalRequests],
    ["Successful Requests (2xx)", reportData.summary.successCount],
    ["Failed / Error Requests", reportData.summary.errorCount],
    ["Error Rate (%)", `${reportData.summary.errorRatePct}%`],
    ["Requests Per Second (RPS)", reportData.summary.rps],
    ["Average Response Time (ms)", reportData.summary.avgMs],
    ["Min Response Time (ms)", reportData.summary.minMs],
    ["Max Response Time (ms)", reportData.summary.maxMs],
    ["P50 Median Response Time (ms)", reportData.summary.p50Ms],
    ["P95 Response Time (ms)", reportData.summary.p95Ms],
    ["P99 Response Time (ms)", reportData.summary.p99Ms],
  ];
  kpis.forEach(([k, v], idx) => {
    const row = s1.getRow(4 + idx);
    const c1 = row.getCell(4);
    const c2 = row.getCell(5);
    c1.value = k;
    c2.value = v;
    c1.font = { name: "Calibri", size: 10, bold: true };
    c2.font = { name: "Calibri", size: 10 };
    c1.fill = STYLES.zebraFill;
    c1.border = STYLES.border;
    c2.border = STYLES.border;
    c2.alignment = { horizontal: "center", vertical: "center" };
    if (k === "Baseline SLA Verdict") applyStatusStyle(c2, v);
  });

  s1.columns = [{ width: 28 }, { width: 42 }, { width: 4 }, { width: 30 }, { width: 22 }];

  // Sheet 2: Endpoint Breakdown
  const s2 = wb.addWorksheet("Endpoint Breakdown", { views: [{ state: "frozen", ySplit: 1 }] });
  styleHeaderRow(
    s2.addRow([
      "Endpoint",
      "Method",
      "Requests",
      "Share (%)",
      "RPS",
      "2xx Success",
      "Errors",
      "Avg (ms)",
      "Min (ms)",
      "Max (ms)",
      "P95 (ms)",
    ])
  );
  reportData.endpoints.forEach((ep, idx) => {
    const row = s2.addRow([
      ep.path,
      ep.method,
      ep.count,
      `${ep.sharePct}%`,
      ep.rps,
      ep.successCount,
      ep.errorCount,
      ep.avgMs,
      ep.minMs,
      ep.maxMs,
      ep.p95Ms,
    ]);
    row.eachCell((cell, col) => {
      cell.border = STYLES.border;
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { horizontal: col === 1 ? "left" : "center", vertical: "center" };
      if (idx % 2 === 1) cell.fill = STYLES.zebraFill;
    });
  });
  s2.columns = [
    { width: 34 },
    { width: 10 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 13 },
    { width: 10 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
  ];

  // Sheet 3: Per-Second Time-Series
  const s3 = wb.addWorksheet("Time-Series (Per Second)", { views: [{ state: "frozen", ySplit: 1 }] });
  styleHeaderRow(
    s3.addRow(["Second (t)", "Requests (RPS)", "2xx Success", "Errors", "Avg Latency (ms)", "Min (ms)", "Max (ms)"])
  );
  reportData.timeSeries.forEach((bucket, idx) => {
    const row = s3.addRow([
      `${bucket.second}s`,
      bucket.count,
      bucket.successCount,
      bucket.errorCount,
      bucket.avgMs,
      bucket.minMs,
      bucket.maxMs,
    ]);
    row.eachCell((cell) => {
      cell.border = STYLES.border;
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { horizontal: "center", vertical: "center" };
      if (idx % 2 === 1) cell.fill = STYLES.zebraFill;
    });
  });
  s3.columns = [12, 16, 14, 10, 18, 12, 12].map((w) => ({ width: w }));

  // Sheet 4: SLA & Status Codes
  const s4 = wb.addWorksheet("Status Codes & SLA");
  styleHeaderRow(s4.addRow(["SLA Check / HTTP Status", "Target / Description", "Observed Value", "Status"]));
  const slaRows = [
    ["Error Rate SLA", "< 1.0% failed requests", `${reportData.summary.errorRatePct}%`, reportData.summary.errorRatePct < 1 ? "PASS" : "FAIL"],
    ["Average Latency SLA", "<= 500 ms average response", `${reportData.summary.avgMs} ms`, reportData.summary.avgMs <= 500 ? "PASS" : "WARN"],
    ["P95 Latency SLA", "<= 1500 ms 95th percentile", `${reportData.summary.p95Ms} ms`, reportData.summary.p95Ms <= 1500 ? "PASS" : "WARN"],
    ["Throughput Target", ">= 50 req/sec under 100 VUs", `${reportData.summary.rps} req/sec`, reportData.summary.rps >= 50 ? "PASS" : "WARN"],
    ...Object.entries(reportData.statusCodes).map(([code, cnt]) => [
      `HTTP ${code}`,
      "Observed HTTP status code count",
      cnt,
      code.startsWith("2") ? "PASS" : "FAIL",
    ]),
  ];
  slaRows.forEach((r) => {
    const row = s4.addRow(r);
    row.eachCell((cell, col) => {
      cell.border = STYLES.border;
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { horizontal: col >= 3 ? "center" : "left", vertical: "center" };
      if (col === 4) applyStatusStyle(cell, r[3]);
    });
  });
  s4.columns = [{ width: 26 }, { width: 34 }, { width: 20 }, { width: 12 }];

  await wb.xlsx.writeFile(xlsxPath);
  fs.writeFileSync(jsonPath, JSON.stringify(reportData, null, 2), "utf-8");
  return { xlsxPath, jsonPath };
}
