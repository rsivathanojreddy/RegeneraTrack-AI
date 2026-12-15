import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const LIVE_TESTS_DIR = path.resolve(__dirname, "..", "..");
export const PROJECT_ROOT = path.resolve(LIVE_TESTS_DIR, "..");
export const RESULTS_ROOT = path.join(PROJECT_ROOT, "Test Results");
export const EXCEL_DIR = path.join(RESULTS_ROOT, "Excel");
export const HTML_DIR = path.join(RESULTS_ROOT, "HTML");
export const SCREENSHOTS_DIR = path.join(RESULTS_ROOT, "Screenshots");
export const LOGS_DIR = path.join(RESULTS_ROOT, "Logs");
export const SUMMARY_DIR = path.join(RESULTS_ROOT, "Summary");

export const DEFAULT_GITHUB_PAGES_URL = "https://rsivathanojreddy.github.io/RegeneraTrack-AI/";

export function loadLiveConfig() {
  const rawUrl = (process.env.BASE_URL || DEFAULT_GITHUB_PAGES_URL).trim();
  const parsed = new URL(rawUrl);

  // Enforce strict rule: live E2E must NEVER run against localhost or local dev servers
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1") {
    throw new Error(
      `Invalid BASE_URL '${rawUrl}': Selenium live E2E tests must target the deployed GitHub Pages URL, not localhost.`
    );
  }

  return {
    baseUrl: rawUrl.endsWith("/") ? rawUrl : `${rawUrl}/`,
    headless: process.env.HEADLESS !== "false",
    explicitWaitMs: Number(process.env.SELENIUM_WAIT_MS || 20000),
    testEmail: process.env.E2E_TEST_EMAIL || "",
    testPassword: process.env.E2E_TEST_PASSWORD || "",
  };
}
