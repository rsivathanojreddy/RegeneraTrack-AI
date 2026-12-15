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

function resolveAdbPath() {
  const sdkAdb = path.join(os.homedir(), "AppData", "Local", "Android", "Sdk", "platform-tools", "adb.exe");
  return fs.existsSync(sdkAdb) ? sdkAdb : "adb";
}

export function loadConfig() {
  const serverUrl = new URL(process.env.APPIUM_SERVER_URL || "http://127.0.0.1:4723");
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
    samplePatientName: "Appium E2E Patient",
    samplePatientEmail: "appium.e2e@regeneratrack.ai",
  };
}
