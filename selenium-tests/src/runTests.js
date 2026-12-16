import { loadConfig } from "./config.js";
import { WebSeleniumManager } from "./driver.js";
import { RegeneraTrackWebE2ESuite } from "./e2eSuite.js";
import { CATEGORIES, generateExcelAnalysisReport } from "./excelReport.js";

async function main() {
  const headed = process.argv.includes("--headed");
  const config = loadConfig({ headed });
  const manager = new WebSeleniumManager(config);
  const suite = new RegeneraTrackWebE2ESuite(manager, config);

  let results = [];
  try {
    console.log(`Starting Full Selenium QA Suite (${config.browser}, headless=${config.headless}) against ${config.baseUrl} ...`);
    await manager.start();
    results = await suite.runAll();
  } finally {
    await manager.stop();
  }

  const { xlsxPath, jsonPath, summary } = await generateExcelAnalysisReport({
    results,
    metadata: {
      reportTitle: "RegeneraTrack AI — Selenium Full QA & Deployable Status Report (100+ Cases)",
      environment: {
        "Generated At": new Date().toISOString(),
        "Frontend URL": config.baseUrl,
        "Backend API URL": config.apiUrl,
        Browser: `${config.browser} (headless=${config.headless})`,
        "Authenticated Web Account": config.testEmail || "Not configured (Backend JWT + unauth web checks executed)",
      },
    },
  });

  console.log("\n=== Selenium Full QA Summary ===");
  console.log(`  Deployable Status: ${summary.deployableStatus}`);
  console.log(`  Verdict: ${summary.verdict}`);
  console.log(
    `  Total: ${summary.total} | Passed: ${summary.passed} | Failed: ${summary.failed} | Skipped: ${summary.skipped} | Executed Pass Rate: ${summary.passRateExecutedPct}%`
  );
  console.log("  Category Breakdown:");
  for (const cat of CATEGORIES) {
    const c = summary.byCategory[cat];
    console.log(`    - ${cat.padEnd(18)} Total=${String(c.total).padStart(2)} | Pass=${String(c.passed).padStart(2)} | Fail=${c.failed} | Skip=${String(c.skipped).padStart(2)} | ${c.status}`);
  }
  console.log(`  Excel Analysis Report: ${xlsxPath}`);
  console.log(`  JSON Summary: ${jsonPath}`);

  const failedCases = results.filter((r) => r.status === "FAIL");
  if (failedCases.length > 0) {
    console.error("\n=== Failed Test Cases ===");
    for (const f of failedCases) {
      console.error(`  - ${f.testId} (${f.testName}): ${f.actualResult}`);
      console.error(`::error::${f.testId} (${f.testName}): ${String(f.actualResult || "").replace(/[\r\n]+/g, " ").slice(0, 220)}`);
    }
  }

  process.exit(summary.failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Selenium Full QA runner failed:", err);
  console.error(`::error::Selenium runner crash: ${String(err?.message || err).replace(/[\r\n]+/g, " ").slice(0, 220)}`);
  process.exit(1);
});
