import { loadLiveConfig } from "../config/env.js";
import { DriverContext } from "../core/driverFactory.js";
import { LiveGitHubPagesE2ESuite } from "../tests/liveE2ESuite.js";
import { generateAllLiveReports } from "./reportGenerator.js";

async function main() {
  const config = loadLiveConfig();
  const ctx = new DriverContext(config);
  const suite = new LiveGitHubPagesE2ESuite(ctx);

  let results = [];
  try {
    await ctx.start();
    results = await suite.runAll();
  } finally {
    await ctx.stop();
  }

  const logPath = ctx.flushLogFile();
  const { summary, excelPath, htmlPath, summaryPath } = await generateAllLiveReports(results, config.baseUrl);

  console.log("\n=== Live GitHub Pages E2E Summary ===");
  console.log(`  Deployment URL:   ${summary.baseUrl}`);
  console.log(`  Total: ${summary.total} | Passed: ${summary.passed} | Failed: ${summary.failed} | Skipped: ${summary.skipped}`);
  console.log(`  Pass Percentage:  ${summary.passPctExecuted}%`);
  console.log(`  Excel Report:     ${excelPath}`);
  console.log(`  HTML Report:      ${htmlPath}`);
  console.log(`  Markdown Summary: ${summaryPath}`);
  console.log(`  Execution Log:    ${logPath}`);

  process.exit(summary.failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Live GitHub Pages E2E runner failed:", err);
  process.exit(1);
});
