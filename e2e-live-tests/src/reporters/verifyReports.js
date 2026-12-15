import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { DEFAULT_GITHUB_PAGES_URL, loadLiveConfig } from "../config/env.js";
import { DriverContext } from "../core/driverFactory.js";
import { LiveGitHubPagesE2ESuite } from "../tests/liveE2ESuite.js";
import { generateAllLiveReports } from "./reportGenerator.js";

async function main() {
  // 1. Verify localhost rejection guard
  const prevUrl = process.env.BASE_URL;
  process.env.BASE_URL = "http://localhost:5173";
  assert.throws(() => loadLiveConfig(), /not localhost/i, "Expected localhost BASE_URL to be rejected");

  // 2. Verify live GitHub Pages default URL loads cleanly
  delete process.env.BASE_URL;
  const cfg = loadLiveConfig();
  assert.equal(cfg.baseUrl, DEFAULT_GITHUB_PAGES_URL);

  // Restore if originally set
  if (prevUrl !== undefined) process.env.BASE_URL = prevUrl;

  // 3. Verify POM suite definitions
  const ctx = new DriverContext(cfg);
  const suite = new LiveGitHubPagesE2ESuite(ctx);
  const cases = suite.buildCases();
  assert.equal(cases.length, 15, "Expected 15 POM test cases");
  assert.equal(new Set(cases.map((c) => c.testId)).size, 15, "Duplicate Test IDs");

  // 4. Verify Excel, HTML, and Markdown report generation in temp dir
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "live-e2e-verify-"));
  try {
    const sampleResults = cases.map((c, idx) => ({
      testId: c.testId,
      module: c.module,
      screen: c.screen,
      testName: c.testName,
      status: idx < 9 ? "PASS" : "SKIP",
      durationSec: 0.85,
      actualResult: "Verification check",
      screenshotPath: "",
      errorDetails: "",
      timestamp: new Date().toISOString(),
    }));

    const { excelPath, htmlPath, summaryPath, summary } = await generateAllLiveReports(sampleResults, cfg.baseUrl, {
      excelDir: path.join(tmpRoot, "Excel"),
      htmlDir: path.join(tmpRoot, "HTML"),
      summaryDir: path.join(tmpRoot, "Summary"),
    });

    assert.equal(fs.existsSync(excelPath), true, "Automation_Test_Report.xlsx missing");
    assert.equal(fs.existsSync(htmlPath), true, "execution-report.html missing");
    assert.equal(fs.existsSync(summaryPath), true, "summary.md missing");
    assert.equal(summary.baseUrl, DEFAULT_GITHUB_PAGES_URL);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(excelPath);
    assert.deepEqual(
      wb.worksheets.map((s) => s.name),
      ["Executive Summary", "Test Execution Details"]
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  console.log("[OK] Verified localhost rejection guard & live BASE_URL configuration");
  console.log(`[OK] Verified ${cases.length} Page Object Model live E2E test definitions`);
  console.log("[OK] Verified Automation_Test_Report.xlsx, execution-report.html, and summary.md generation");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
