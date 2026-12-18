import { loadConfig } from "./config.js";
import { AndroidAppiumManager, runPreflightChecks } from "./driverManager.js";
import { RegeneraTrackAndroidE2ESuite } from "./e2eSuite.js";
import { CATEGORIES, generateExcelAnalysisReport } from "./excelReport.js";
import { generateTestResultsBundle } from "./publishReport.js";

function printPreflight(preflight) {
  console.log("=== Appium Android E2E Pre-flight Check (Node.js) ===");
  console.log(`  APK Exists (${preflight.apkPath}): ${preflight.apkExists}`);
  console.log(`  ADB Available (${preflight.adbPath}): ${preflight.adbAvailable}`);
  console.log(
    `  Connected Android Devices: ${preflight.connectedDevices.length ? preflight.connectedDevices.join(", ") : "None"}`
  );
  console.log(`  Appium Server Reachable: ${preflight.appiumServerReachable}`);

  return (
    preflight.apkExists &&
    preflight.adbAvailable &&
    preflight.connectedDevices.length > 0 &&
    preflight.appiumServerReachable
  );
}

async function main() {
  const preflightOnly = process.argv.includes("--preflight");
  const offlineAudit = process.argv.includes("--offline-audit");
  const config = loadConfig();
  const preflight = await runPreflightChecks(config);
  const ready = printPreflight(preflight);

  if (preflightOnly) process.exit(ready ? 0 : 1);
  if (!ready && !offlineAudit) {
    console.error(`::error::Appium preflight not ready: ${JSON.stringify(preflight)}`);
    console.log("\nRun `npm run audit:offline` to execute Unit, API Validation, and APK Deployable Status checks without a connected device.");
    process.exit(2);
  }

  const manager = new AndroidAppiumManager(config);
  const suite = new RegeneraTrackAndroidE2ESuite(manager, config);

  let results = [];
  if (ready && !offlineAudit) {
    try {
      console.log("\nStarting Node.js Appium UiAutomator2 session...");
      await manager.startSession();
      results = await suite.runAll();
    } finally {
      await manager.stopSession();
    }
  } else {
    console.log("\nRunning Offline Mobile Audit (Unit + Backend API Validation + APK/Capacitor Deployable Status)...");
    results = await suite.runAll();
  }

  const reportMetadata = {
    reportTitle: "RegeneraTrack AI — Appium Mobile QA & Deployable Status Report (100+ Cases)",
    environment: {
      "Generated At": new Date().toISOString(),
      "Build Number": config.buildNumber,
      "Application Package": config.appPackage,
      "Main Activity": config.appActivity,
      "APK File": config.apkPath,
      "Appium Server URL": config.appiumServerUrl,
      "Connected Device(s)": preflight.connectedDevices.join(", ") || "None (Offline Audit Mode)",
      "Execution Mode": ready && !offlineAudit ? "LIVE_APPIUM_NODEJS_E2E" : "OFFLINE_AUDIT_NO_DEVICE",
    },
  };

  const { xlsxPath, jsonPath, summary } = await generateExcelAnalysisReport({
    results,
    metadata: reportMetadata,
  });

  const published = await generateTestResultsBundle({
    results,
    summary,
    metadata: reportMetadata,
    xlsxPath,
    buildNumber: config.buildNumber,
    pagesBaseUrl: config.pagesBaseUrl,
  });

  console.log("\n=== Appium Mobile QA Summary ===");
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
  console.log(`  Standardized Test Results: ${published.testResultsDir}`);
  console.log(`  HTML Execution Report: ${published.htmlPath}`);
  console.log(`  Markdown Summary: ${published.summaryPath}`);

  const failedCases = results.filter((r) => r.status === "FAIL");
  if (failedCases.length > 0) {
    console.error("\n=== Failed Mobile Test Cases ===");
    for (const f of failedCases) {
      console.error(`  - ${f.testId} (${f.testName}): ${f.actualResult}`);
      console.error(`::error::${f.testId} (${f.testName}): ${String(f.actualResult || "").replace(/[\r\n]+/g, " ").slice(0, 220)}`);
    }
  }

  process.exit(summary.failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Appium E2E runner failed:", err);
  console.error(`::error::Appium runner crash: ${String(err?.message || err).replace(/[\r\n]+/g, " ").slice(0, 220)}`);
  process.exit(1);
});
