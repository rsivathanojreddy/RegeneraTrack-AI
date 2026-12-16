import fs from "node:fs";
import path from "node:path";
import { APPIUM_TESTS_DIR, TEST_RESULTS_DIR } from "./config.js";
import { CATEGORIES } from "./excelReport.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function copyDirectoryFiles(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return [];
  fs.mkdirSync(destDir, { recursive: true });
  const copied = [];
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (!entry.isFile() || entry.name === ".gitkeep") continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    fs.copyFileSync(srcPath, destPath);
    copied.push(entry.name);
  }
  return copied;
}

function resolveScreenshotRef(rawPath, baseDir = APPIUM_TESTS_DIR) {
  if (!rawPath) return "";
  const abs = path.isAbsolute(rawPath) ? rawPath : path.resolve(baseDir, rawPath);
  if (!fs.existsSync(abs)) return "";
  return path.basename(abs);
}

function buildMarkdownSummary({ summary, buildNumber, executedAt, reportUrl }) {
  const failedItems = summary.failedTests || [];
  const lines = [
    "# Android Appium Test Summary",
    "",
    `Build Number: ${buildNumber}`,
    `Execution Date: ${executedAt}`,
    "",
    `Total Tests: ${summary.total}`,
    `Passed: ${summary.passed}`,
    `Failed: ${summary.failed}`,
    `Skipped: ${summary.skipped}`,
    `Pass Rate: ${summary.passRateExecutedPct}% (Overall: ${summary.passRateAllPct}%)`,
    "",
    "Report URL:",
    reportUrl,
    "",
    "## Category Breakdown",
    "",
    "| Category | Total | Passed | Failed | Skipped | Status |",
    "|---|---:|---:|---:|---:|---|",
  ];

  for (const cat of CATEGORIES) {
    const c = summary.byCategory[cat];
    lines.push(`| ${cat} | ${c.total} | ${c.passed} | ${c.failed} | ${c.skipped} | ${c.status} |`);
  }

  lines.push("", "## Failed Tests", "");
  if (failedItems.length === 0) {
    lines.push("- None");
  } else {
    for (const item of failedItems) {
      lines.push(`- **${item.testId}** — ${item.testName}: ${item.actualResult}`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

function buildExecutionLog({ results, summary, metadata, buildNumber, executedAt, reportUrl }) {
  const lines = [
    "============================================================",
    "RegeneraTrack AI — Android Appium E2E Execution Log",
    "============================================================",
    `Build Number : ${buildNumber}`,
    `Executed At  : ${executedAt}`,
    `Report URL   : ${reportUrl}`,
    `Verdict      : ${summary.verdict} (${summary.deployableStatus})`,
    `Totals       : Total=${summary.total}, Passed=${summary.passed}, Failed=${summary.failed}, Skipped=${summary.skipped}, ExecutedPassRate=${summary.passRateExecutedPct}%`,
    "",
    "Environment:",
  ];

  for (const [k, v] of Object.entries(metadata?.environment || {})) {
    lines.push(`  - ${k}: ${v}`);
  }

  lines.push("", "Test Execution Trace:");
  for (const r of results) {
    lines.push(
      `[${r.timestamp || executedAt}] [${r.status}] ${r.testId} | ${r.category} | ${r.module} | ${r.testName} (${r.durationSec}s) -> ${r.actualResult}`
    );
    if (r.errorDetails) {
      lines.push(`    ERROR: ${r.errorDetails}`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

function buildHtmlDashboard({ results, summary, metadata, buildNumber, executedAt, reportUrl, baseDir }) {
  const categoryRows = CATEGORIES.map((cat) => {
    const c = summary.byCategory[cat];
    const badgeClass = c.status === "PASS" ? "pass" : c.status === "FAIL" ? "fail" : "skip";
    return `<tr>
      <td><strong>${escapeHtml(cat)}</strong></td>
      <td>${c.total}</td>
      <td>${c.passed}</td>
      <td>${c.failed}</td>
      <td>${c.skipped}</td>
      <td>${c.passRateExecutedPct}%</td>
      <td>${c.durationSec}s</td>
      <td><span class="badge ${badgeClass}">${escapeHtml(c.status)}</span></td>
    </tr>`;
  }).join("\n");

  const testRows = results
    .map((r) => {
      const badgeClass = r.status === "PASS" ? "pass" : r.status === "FAIL" ? "fail" : "skip";
      const shotFile = resolveScreenshotRef(r.screenshotPath, baseDir);
      const shotCell = shotFile
        ? `<a href="./screenshots/${escapeHtml(shotFile)}" target="_blank" rel="noopener">View</a>`
        : "N/A";
      return `<tr data-status="${escapeHtml(r.status)}" data-category="${escapeHtml(r.category)}">
        <td><code>${escapeHtml(r.testId)}</code></td>
        <td>${escapeHtml(r.category)}</td>
        <td>${escapeHtml(r.module)}</td>
        <td>${escapeHtml(r.testName)}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(r.status)}</span></td>
        <td>${Number(r.durationSec || 0).toFixed(2)}s</td>
        <td>${escapeHtml(r.actualResult)}${r.errorDetails ? `<div class="err">${escapeHtml(r.errorDetails)}</div>` : ""}</td>
        <td>${shotCell}</td>
      </tr>`;
    })
    .join("\n");

  const envBadges = Object.entries(metadata?.environment || {})
    .map(([k, v]) => `<span class="env-pill"><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</span>`)
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>RegeneraTrack AI — Android Appium E2E Execution Report</title>
  <style>
    :root { --bg: #f8fafc; --card: #ffffff; --ink: #0f172a; --muted: #475569; --line: #e2e8f0; --brand: #1e3a8a; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 28px; background: var(--bg); color: var(--ink); line-height: 1.45; }
    .wrap { max-width: 1360px; margin: 0 auto; }
    header { background: linear-gradient(135deg, #1e3a8a, #0f766e); color: #fff; border-radius: 14px; padding: 24px 28px; margin-bottom: 20px; }
    header h1 { margin: 0 0 6px; font-size: 24px; }
    .meta { font-size: 13px; opacity: 0.92; display: flex; flex-wrap: wrap; gap: 16px; }
    .actions { margin-top: 14px; display: flex; flex-wrap: wrap; gap: 10px; }
    .actions a { color: #fff; background: rgba(255,255,255,0.16); text-decoration: none; padding: 6px 12px; border-radius: 8px; font-size: 13px; font-weight: 600; border: 1px solid rgba(255,255,255,0.28); }
    .actions a:hover { background: rgba(255,255,255,0.26); }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 18px; }
    .card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; }
    .card .label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; letter-spacing: 0.04em; }
    .card .val { font-size: 24px; font-weight: 800; margin-top: 4px; }
    .env { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
    .env-pill { background: #fff; border: 1px solid var(--line); border-radius: 999px; padding: 5px 12px; font-size: 12px; color: var(--muted); }
    h2 { color: var(--brand); font-size: 18px; margin: 22px 0 10px; }
    .toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 12px; }
    .btn { border: 1px solid var(--line); background: #fff; border-radius: 8px; padding: 6px 12px; cursor: pointer; font-weight: 600; font-size: 13px; }
    .btn.active { background: var(--brand); color: #fff; border-color: var(--brand); }
    input[type="search"], select { border: 1px solid var(--line); border-radius: 8px; padding: 7px 10px; font-size: 13px; background: #fff; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid var(--line); font-size: 13px; border-radius: 10px; overflow: hidden; }
    th, td { border: 1px solid var(--line); padding: 9px 10px; text-align: left; vertical-align: top; }
    th { background: var(--brand); color: #fff; font-weight: 600; }
    tr:nth-child(even) { background: #f8fafc; }
    .badge { padding: 3px 9px; border-radius: 999px; font-weight: 700; font-size: 11px; display: inline-block; }
    .pass { background: #dcfce7; color: #166534; }
    .fail { background: #fee2e2; color: #991b1b; }
    .skip { background: #fef3c7; color: #92400e; }
    .err { margin-top: 4px; color: #991b1b; font-size: 12px; font-family: ui-monospace, monospace; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>RegeneraTrack AI — Android Appium E2E Report</h1>
      <div class="meta">
        <span><strong>Build:</strong> #${escapeHtml(buildNumber)}</span>
        <span><strong>Execution Date:</strong> ${escapeHtml(executedAt)}</span>
        <span><strong>Deployable Status:</strong> ${escapeHtml(summary.deployableStatus)}</span>
        <span><strong>Live URL:</strong> ${escapeHtml(reportUrl)}</span>
      </div>
      <div class="actions">
        <a href="./summary.md" target="_blank" rel="noopener">Markdown Summary (summary.md)</a>
        <a href="./logs/appium-execution.log" target="_blank" rel="noopener">Execution Log</a>
        <a href="../index.html">Reports History Index</a>
      </div>
    </header>

    <div class="kpis">
      <div class="card"><div class="label">Total Tests</div><div class="val">${summary.total}</div></div>
      <div class="card"><div class="label">Passed</div><div class="val" style="color:#166534">${summary.passed}</div></div>
      <div class="card"><div class="label">Failed</div><div class="val" style="color:#991b1b">${summary.failed}</div></div>
      <div class="card"><div class="label">Skipped</div><div class="val" style="color:#92400e">${summary.skipped}</div></div>
      <div class="card"><div class="label">Pass Rate (Executed)</div><div class="val">${summary.passRateExecutedPct}%</div></div>
      <div class="card"><div class="label">Duration</div><div class="val">${summary.totalDurationSec}s</div></div>
    </div>

    <div class="env">${envBadges}</div>

    <h2>Category &amp; Module Summary</h2>
    <table>
      <thead><tr><th>Category</th><th>Total</th><th>Passed</th><th>Failed</th><th>Skipped</th><th>Executed Pass %</th><th>Duration</th><th>Status</th></tr></thead>
      <tbody>${categoryRows}</tbody>
    </table>

    <h2>Detailed Test Execution (${summary.total} Cases)</h2>
    <div class="toolbar">
      <button class="btn active" data-filter="ALL">All (${summary.total})</button>
      <button class="btn" data-filter="PASS">Passed (${summary.passed})</button>
      <button class="btn" data-filter="FAIL">Failed (${summary.failed})</button>
      <button class="btn" data-filter="SKIP">Skipped (${summary.skipped})</button>
      <select id="catFilter">
        <option value="ALL">All Categories</option>
        ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
      </select>
      <input id="searchBox" type="search" placeholder="Search Test ID, module, or test name..." />
    </div>
    <table id="casesTable">
      <thead><tr><th>Test ID</th><th>Category</th><th>Module</th><th>Test Name</th><th>Status</th><th>Duration</th><th>Observed Result</th><th>Screenshot</th></tr></thead>
      <tbody>${testRows}</tbody>
    </table>
  </div>
  <script>
    (function () {
      let statusFilter = "ALL";
      const rows = Array.from(document.querySelectorAll("#casesTable tbody tr"));
      const btns = Array.from(document.querySelectorAll("[data-filter]"));
      const catFilter = document.getElementById("catFilter");
      const searchBox = document.getElementById("searchBox");

      function applyFilters() {
        const cat = catFilter.value;
        const q = searchBox.value.trim().toLowerCase();
        for (const tr of rows) {
          const okStatus = statusFilter === "ALL" || tr.dataset.status === statusFilter;
          const okCat = cat === "ALL" || tr.dataset.category === cat;
          const okSearch = !q || tr.textContent.toLowerCase().includes(q);
          tr.style.display = okStatus && okCat && okSearch ? "" : "none";
        }
      }

      for (const btn of btns) {
        btn.addEventListener("click", () => {
          statusFilter = btn.dataset.filter;
          btns.forEach((b) => b.classList.toggle("active", b === btn));
          applyFilters();
        });
      }
      catFilter.addEventListener("change", applyFilters);
      searchBox.addEventListener("input", applyFilters);
    })();
  </script>
</body>
</html>`;
}

export async function generateTestResultsBundle({
  results,
  summary,
  metadata,
  xlsxPath,
  testResultsDir = TEST_RESULTS_DIR,
  baseDir = APPIUM_TESTS_DIR,
  buildNumber = process.env.BUILD_NUMBER || process.env.GITHUB_RUN_NUMBER || "local",
  pagesBaseUrl = "https://rsivathanojreddy.github.io/RegeneraTrack-AI",
}) {
  const executedAt = new Date().toISOString();
  const cleanRoot = pagesBaseUrl.replace(/\/$/, "");
  const reportUrl = `${cleanRoot}/reports/latest/execution-report.html`;

  const excelDir = path.join(testResultsDir, "Excel");
  const htmlDir = path.join(testResultsDir, "HTML");
  const htmlScreenshotsDir = path.join(htmlDir, "screenshots");
  const htmlLogsDir = path.join(htmlDir, "logs");
  const screenshotsDir = path.join(testResultsDir, "Screenshots");
  const logsDir = path.join(testResultsDir, "Logs");
  const summaryDir = path.join(testResultsDir, "Summary");

  for (const dir of [excelDir, htmlDir, htmlScreenshotsDir, htmlLogsDir, screenshotsDir, logsDir, summaryDir]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const normalizedResults = results.map((r) => ({
    ...r,
    failedTests: undefined,
  }));
  const enrichedSummary = {
    ...summary,
    failedTests: results.filter((r) => r.status === "FAIL"),
  };

  // 1. Standard Excel report path: Test Results/Excel/Automation_Test_Report.xlsx
  const targetExcelPath = path.join(excelDir, "Automation_Test_Report.xlsx");
  if (xlsxPath && fs.existsSync(xlsxPath)) {
    fs.copyFileSync(xlsxPath, targetExcelPath);
  }

  // 2. Copy captured screenshots to both Test Results/Screenshots and Test Results/HTML/screenshots
  const sourceShotsDir = path.join(baseDir, "screenshots");
  copyDirectoryFiles(sourceShotsDir, screenshotsDir);
  copyDirectoryFiles(sourceShotsDir, htmlScreenshotsDir);

  // 3. Write logs to Test Results/Logs and Test Results/HTML/logs
  const logContent = buildExecutionLog({
    results: normalizedResults,
    summary: enrichedSummary,
    metadata,
    buildNumber,
    executedAt,
    reportUrl,
  });
  const logPath = path.join(logsDir, "appium-execution.log");
  const htmlLogPath = path.join(htmlLogsDir, "appium-execution.log");
  fs.writeFileSync(logPath, logContent, "utf-8");
  fs.writeFileSync(htmlLogPath, logContent, "utf-8");

  // 4. Write Summary markdown to Test Results/Summary/summary.md and Test Results/HTML/summary.md
  const summaryMd = buildMarkdownSummary({
    summary: enrichedSummary,
    buildNumber,
    executedAt,
    reportUrl,
  });
  const summaryPath = path.join(summaryDir, "summary.md");
  const htmlSummaryPath = path.join(htmlDir, "summary.md");
  fs.writeFileSync(summaryPath, summaryMd, "utf-8");
  fs.writeFileSync(htmlSummaryPath, summaryMd, "utf-8");

  // 5. Write HTML report to Test Results/HTML/execution-report.html
  const htmlContent = buildHtmlDashboard({
    results: normalizedResults,
    summary: enrichedSummary,
    metadata,
    buildNumber,
    executedAt,
    reportUrl,
    baseDir,
  });
  const htmlPath = path.join(htmlDir, "execution-report.html");
  fs.writeFileSync(htmlPath, htmlContent, "utf-8");

  return {
    testResultsDir,
    excelPath: targetExcelPath,
    htmlPath,
    summaryPath,
    logPath,
    screenshotsDir,
    reportUrl,
  };
}

export function writePagesHistoryIndex(reportsRootDir) {
  fs.mkdirSync(reportsRootDir, { recursive: true });
  const historyDir = path.join(reportsRootDir, "history");
  const builds = fs.existsSync(historyDir)
    ? fs
        .readdirSync(historyDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort()
        .reverse()
    : [];

  const historyListHtml = builds.length
    ? builds
        .map((b) => `<li><a href="./history/${escapeHtml(b)}/execution-report.html">${escapeHtml(b)}</a> — <a href="./history/${escapeHtml(b)}/summary.md">summary.md</a></li>`)
        .join("\n")
    : "<li>No historical builds archived yet.</li>";

  const indexHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>RegeneraTrack AI — Android Appium Reports Archive</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 36px auto; max-width: 860px; padding: 0 20px; background: #f8fafc; color: #0f172a; }
    h1 { color: #1e3a8a; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 18px; }
    a { color: #1d4ed8; font-weight: 600; text-decoration: none; }
    a:hover { text-decoration: underline; }
    li { margin: 8px 0; }
  </style>
</head>
<body>
  <h1>RegeneraTrack AI — Android Appium Reports</h1>
  <div class="card">
    <h2>Latest Execution</h2>
    <p><a href="./latest/execution-report.html">Open Latest HTML Execution Report</a> | <a href="./latest/summary.md">Markdown Summary</a></p>
  </div>
  <div class="card">
    <h2>Build History</h2>
    <ul>${historyListHtml}</ul>
  </div>
</body>
</html>`;

  const indexPath = path.join(reportsRootDir, "index.html");
  fs.writeFileSync(indexPath, indexHtml, "utf-8");
  return indexPath;
}

if (process.argv.includes("--pages-index")) {
  const idx = process.argv.indexOf("--pages-index");
  const targetDir = process.argv[idx + 1] ? path.resolve(process.argv[idx + 1]) : path.resolve("reports");
  const out = writePagesHistoryIndex(targetDir);
  console.log(`Generated GitHub Pages reports index: ${out}`);
}
