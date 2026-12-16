import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const APPIUM_TESTS_DIR = path.resolve(__dirname, "..");
export const PROJECT_ROOT = path.resolve(APPIUM_TESTS_DIR, "..");
export const SCREENSHOTS_DIR = path.join(APPIUM_TESTS_DIR, "screenshots");
export const REPORTS_DIR = path.join(APPIUM_TESTS_DIR, "reports");
export const TEST_DATA_DIR = path.join(APPIUM_TESTS_DIR, "test-data");
export const TEST_RESULTS_DIR = process.env.TEST_RESULTS_DIR
  ? path.resolve(process.env.TEST_RESULTS_DIR)
  : path.join(PROJECT_ROOT, "Test Results");

function resolveAdbPath() {
  const sdkEnv = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (sdkEnv) {
    const candidate = path.join(
      sdkEnv,
      "platform-tools",
      process.platform === "win32" ? "adb.exe" : "adb"
    );
    if (fs.existsSync(candidate)) return candidate;
  }
  const winSdkAdb = path.join(
    os.homedir(),
    "AppData",
    "Local",
    "Android",
    "Sdk",
    "platform-tools",
    "adb.exe"
  );
  if (fs.existsSync(winSdkAdb)) return winSdkAdb;
  const linuxSdkAdb = path.join(os.homedir(), "Android", "Sdk", "platform-tools", "adb");
  if (fs.existsSync(linuxSdkAdb)) return linuxSdkAdb;
  return "adb";
}

export function loadConfig() {
  const serverUrl = new URL(process.env.APPIUM_SERVER_URL || "http://127.0.0.1:4723");
  const repoOwner = process.env.GITHUB_REPOSITORY_OWNER || "rsivathanojreddy";
  const repoSlug = process.env.GITHUB_REPOSITORY || `${repoOwner}/RegeneraTrack-AI`;
  const repoName = repoSlug.split("/")[1] || "RegeneraTrack-AI";
  const defaultPagesRoot = `https://${repoOwner}.github.io/${repoName}`;

  return {
    appiumProtocol: serverUrl.protocol.replace(":", ""),
    appiumHostname: serverUrl.hostname,
    appiumPort: Number(serverUrl.port || 4723),
    appiumPath: serverUrl.pathname === "/" ? "/" : serverUrl.pathname,
    appiumServerUrl: serverUrl.toString().replace(/\/$/, ""),
    platformName: "Android",
    automationName: "UiAutomator2",
    deviceName: process.env.APPIUM_DEVICE_NAME || "Android Emulator",
    udid: process.env.APPIUM_UDID || "",
    appPackage: process.env.APPIUM_APP_PACKAGE || "com.example.regeneratrackai",
    appActivity: process.env.APPIUM_APP_ACTIVITY || ".MainActivity",
    apkPath: process.env.APPIUM_APK_PATH || path.join(PROJECT_ROOT, "RegeneraTrack-AI.apk"),
    adbPath: resolveAdbPath(),
    explicitWaitMs: Number(process.env.APPIUM_WAIT_MS || 20000),
    noReset: process.env.APPIUM_NO_RESET === "true",
    testEmail: process.env.APPIUM_TEST_EMAIL || "",
    testPassword: process.env.APPIUM_TEST_PASSWORD || "",
    buildNumber: process.env.BUILD_NUMBER || process.env.GITHUB_RUN_NUMBER || "local",
    pagesBaseUrl: (process.env.PAGES_BASE_URL || defaultPagesRoot).replace(/\/$/, ""),
    samplePatientName: "Appium E2E Patient",
    samplePatientEmail: "appium.e2e@regeneratrack.ai",
  };
}
