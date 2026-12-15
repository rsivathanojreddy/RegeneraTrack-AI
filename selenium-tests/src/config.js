import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SELENIUM_TESTS_DIR = path.resolve(__dirname, "..");
export const PROJECT_ROOT = path.resolve(SELENIUM_TESTS_DIR, "..");
export const SCREENSHOTS_DIR = path.join(SELENIUM_TESTS_DIR, "screenshots");
export const REPORTS_DIR = path.join(SELENIUM_TESTS_DIR, "reports");
export const TEST_DATA_DIR = path.join(SELENIUM_TESTS_DIR, "test-data");

export function loadConfig({ headed = false } = {}) {
  return {
    baseUrl: (process.env.SELENIUM_BASE_URL || "http://localhost:5173").replace(/\/$/, ""),
    apiUrl: (process.env.SELENIUM_API_URL || "http://127.0.0.1:8000").replace(/\/$/, ""),
    browser: (process.env.SELENIUM_BROWSER || "chrome").toLowerCase(),
    headless: headed ? false : process.env.SELENIUM_HEADLESS !== "false",
    explicitWaitMs: Number(process.env.SELENIUM_WAIT_MS || 15000),
    testEmail: process.env.SELENIUM_TEST_EMAIL || "",
    testPassword: process.env.SELENIUM_TEST_PASSWORD || "",
    samplePatientName: "Selenium E2E Patient",
    samplePatientEmail: "selenium.e2e@regeneratrack.ai",
  };
}
