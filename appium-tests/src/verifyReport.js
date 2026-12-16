import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { loadConfig } from "./config.js";
import { AndroidAppiumManager, ensureSampleCbctPng } from "./driverManager.js";
import { RegeneraTrackAndroidE2ESuite } from "./e2eSuite.js";
import { generateExcelAnalysisReport } from "./excelReport.js";
import { generateTestResultsBundle, writePagesHistoryIndex } from "./publishReport.js";

async function main() {
  const cfg = loadConfig();
  const pngPath = ensureSampleCbctPng();
  assert.equal(fs.existsSync(pngPath), true, "Sample CBCT PNG missing");

  const suite = new RegeneraTrackAndroidE2ESuite(new AndroidAppiumManager(cfg), cfg);
  const cases = suite.buildCases();
  assert.ok(cases.length > 100, `Expected >100 cases, got ${cases.length}`);
  assert.equal(new Set(cases.map((c) => c.testId)).size, cases.length, "Duplicate Test IDs");
  assert.equal(new Set(cases.map((c) => c.testName)).size, cases.length, "Duplicate Test Names");

  const sampleResults = cases.map((c, idx) => ({
    testId: c.testId,
    category: c.category,
    module: c.module,
    screen: c.screen,
    testName: c.testName,
    priority: c.priority,
    context: c.context,
    preconditions: c.preconditions,
    steps: c.steps,
    expectedResult: c.expectedResult,
    actualResult: "Report structure verification",
    status: idx < 40 ? "PASS" : "SKIP",
    durationSec: 0.45,
    screenshotPath: "",
    errorDetails: "",
    timestamp: new Date().toISOString(),
  }));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "appium-report-verify-"));
  try {
    const { xlsxPath, jsonPath, summary } = await generateExcelAnalysisReport({
      results: sampleResults,
      reportsDir: tmpDir,
      filenamePrefix: "Verification_Sample",
      metadata: {
        reportTitle: "RegeneraTrack AI — Appium Report Verification",
        environment: { "Execution Mode": "REPORT_GENERATOR_SELF_TEST" },
      },
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(xlsxPath);
    assert.deepEqual(
      wb.worksheets.map((s) => s.name),
      ["Executive Summary", "All Test Cases (100+)", "Category & Module Analysis", "Deployable Status", "Execution Timing"]
    );
    assert.equal(summary.total, cases.length);
    assert.equal(fs.existsSync(jsonPath), true);

    const testResultsDir = path.join(tmpDir, "Test Results");
    const metadata = {
      reportTitle: "RegeneraTrack AI — Appium Report Verification",
      environment: { "Execution Mode": "REPORT_GENERATOR_SELF_TEST" },
    };
    const published = await generateTestResultsBundle({
      results: sampleResults,
      summary,
      metadata,
      xlsxPath,
      testResultsDir,
      buildNumber: "001",
      pagesBaseUrl: cfg.pagesBaseUrl,
    });

    assert.equal(fs.existsSync(published.excelPath), true, "Missing Automation_Test_Report.xlsx");
    assert.equal(fs.existsSync(published.htmlPath), true, "Missing execution-report.html");
    assert.equal(fs.existsSync(published.summaryPath), true, "Missing summary.md");
    assert.equal(fs.existsSync(published.logPath), true, "Missing appium-execution.log");

    const htmlBody = fs.readFileSync(published.htmlPath, "utf-8");
    assert.ok(htmlBody.includes("RegeneraTrack AI — Android Appium E2E Report"));
    const mdBody = fs.readFileSync(published.summaryPath, "utf-8");
    assert.ok(mdBody.includes("# Android Appium Test Summary"));
    assert.ok(mdBody.includes("/reports/latest/execution-report.html"));

    const pagesReportsDir = path.join(tmpDir, "pages-reports");
    fs.mkdirSync(path.join(pagesReportsDir, "history", "build-001"), { recursive: true });
    const indexPath = writePagesHistoryIndex(pagesReportsDir);
    assert.equal(fs.existsSync(indexPath), true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`[OK] Verified ${cases.length} unique Appium test cases across all 5 categories`);
  console.log("[OK] Verified 5-sheet ExcelJS Analysis Workbook, HTML execution report, Markdown summary, and Pages index");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
