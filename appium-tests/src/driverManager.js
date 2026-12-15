import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { remote } from "webdriverio";
import { APPIUM_TESTS_DIR, SCREENSHOTS_DIR, TEST_DATA_DIR } from "./config.js";

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(tag, data) {
  const tagBuf = Buffer.from(tag, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([tagBuf, data])), 0);
  return Buffer.concat([lenBuf, tagBuf, data, crcBuf]);
}

export function ensureSampleCbctPng() {
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
  const target = path.join(TEST_DATA_DIR, "sample_cbct_scan.png");
  if (!fs.existsSync(target)) {
    const width = 16;
    const height = 16;
    const raw = [];
    for (let y = 0; y < height; y += 1) {
      raw.push(0);
      for (let x = 0; x < width; x += 1) {
        const val = (x * 16 + y * 8) % 256;
        raw.push(val, val, val);
      }
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 2;
    const idat = zlib.deflateSync(Buffer.from(raw));
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      pngChunk("IHDR", ihdr),
      pngChunk("IDAT", idat),
      pngChunk("IEND", Buffer.alloc(0)),
    ]);
    fs.writeFileSync(target, png);
  }
  return target;
}

export async function runPreflightChecks(config) {
  const report = {
    apkExists: fs.existsSync(config.apkPath),
    apkPath: config.apkPath,
    adbPath: config.adbPath,
    adbAvailable: false,
    connectedDevices: [],
    appiumServerReachable: false,
  };

  try {
    const stdout = execFileSync(config.adbPath, ["devices"], { encoding: "utf-8", timeout: 10000 });
    report.adbAvailable = true;
    report.connectedDevices = stdout
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.trim())
      .filter((line) => line.includes("\tdevice"))
      .map((line) => line.split("\t")[0]);
  } catch {
    report.adbAvailable = false;
  }

  try {
    const res = await fetch(`${config.appiumServerUrl}/status`, { signal: AbortSignal.timeout(3000) });
    report.appiumServerReachable = res.ok;
  } catch {
    report.appiumServerReachable = false;
  }

  return report;
}

export class AndroidAppiumManager {
  constructor(config) {
    this.config = config;
    this.driver = null;
    this.webviewContext = null;
  }

  async startSession() {
    const capabilities = {
      platformName: this.config.platformName,
      "appium:automationName": this.config.automationName,
      "appium:deviceName": this.config.deviceName,
      "appium:appPackage": this.config.appPackage,
      "appium:appActivity": this.config.appActivity,
      "appium:autoGrantPermissions": true,
      "appium:noReset": this.config.noReset,
      "appium:chromedriverAutodownload": true,
      "appium:ensureWebviewsHavePages": true,
      "appium:newCommandTimeout": 180,
    };
    if (this.config.udid) capabilities["appium:udid"] = this.config.udid;
    if (fs.existsSync(this.config.apkPath)) capabilities["appium:app"] = this.config.apkPath;

    this.driver = await remote({
      protocol: this.config.appiumProtocol,
      hostname: this.config.appiumHostname,
      port: this.config.appiumPort,
      path: this.config.appiumPath,
      logLevel: "error",
      capabilities,
    });
    return this.driver;
  }

  async stopSession() {
    if (this.driver) {
      try {
        await this.driver.deleteSession();
      } catch {
        // Ignore teardown errors
      } finally {
        this.driver = null;
      }
    }
  }

  async switchToNative() {
    await this.driver.switchContext("NATIVE_APP");
  }

  async switchToWebview(timeoutMs = this.config.explicitWaitMs) {
    const deadline = Date.now() + timeoutMs;
    const targetPrefix = `WEBVIEW_${this.config.appPackage}`;
    while (Date.now() < deadline) {
      const contexts = await this.driver.getContexts();
      const match = contexts.find((c) => c === targetPrefix || c.startsWith("WEBVIEW_"));
      if (match) {
        await this.driver.switchContext(match);
        this.webviewContext = match;
        await this.waitDocumentReady(timeoutMs);
        return match;
      }
      await this.sleep(500);
    }
    throw new Error(`WebView context not found within ${timeoutMs}ms`);
  }

  async waitDocumentReady(timeoutMs = this.config.explicitWaitMs) {
    await this.driver.waitUntil(
      async () => (await this.driver.execute(() => document.readyState)) === "complete",
      { timeout: timeoutMs, timeoutMsg: "WebView document did not finish loading" }
    );
  }

  async waitVisible(selector, timeoutMs = this.config.explicitWaitMs) {
    const el = await this.driver.$(selector);
    await el.waitForDisplayed({ timeout: timeoutMs });
    return el;
  }

  async waitPresent(selector, timeoutMs = this.config.explicitWaitMs) {
    const el = await this.driver.$(selector);
    await el.waitForExist({ timeout: timeoutMs });
    return el;
  }

  async click(selector, timeoutMs = this.config.explicitWaitMs) {
    const el = await this.waitVisible(selector, timeoutMs);
    await el.scrollIntoView({ block: "center" });
    await el.click();
    return el;
  }

  async fill(selector, value, clear = true, timeoutMs = this.config.explicitWaitMs) {
    const el = await this.waitVisible(selector, timeoutMs);
    await el.scrollIntoView({ block: "center" });
    if (clear) await el.clearValue();
    await el.setValue(value);
    return el;
  }

  async waitUrlContains(fragment, timeoutMs = this.config.explicitWaitMs) {
    await this.driver.waitUntil(
      async () => (await this.currentRoute()).includes(fragment),
      { timeout: timeoutMs, timeoutMsg: `Expected route containing '${fragment}'` }
    );
  }

  async navigateSpa(routePath) {
    await this.driver.execute((target) => {
      window.history.pushState({}, "", target);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, routePath);
    await this.sleep(600);
  }

  async currentRoute() {
    return String(await this.driver.execute(() => window.location.pathname + window.location.search));
  }

  async bodyText() {
    return String(await this.driver.execute(() => (document.body ? document.body.innerText : "")));
  }

  async sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async captureScreenshot(testId, label = "") {
    if (!this.driver) return "";
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const suffix = label ? `_${label}` : "";
    const outPath = path.join(SCREENSHOTS_DIR, `${stamp}_${testId}${suffix}.png`);
    let prevCtx = null;
    try {
      prevCtx = await this.driver.getContext();
      if (prevCtx !== "NATIVE_APP") await this.driver.switchContext("NATIVE_APP");
      const base64Img = await this.driver.takeScreenshot();
      fs.writeFileSync(outPath, base64Img, "base64");
      return path.relative(APPIUM_TESTS_DIR, outPath);
    } catch {
      return "";
    } finally {
      if (prevCtx && prevCtx !== "NATIVE_APP") {
        try {
          await this.driver.switchContext(prevCtx);
        } catch {
          // Ignore restore error
        }
      }
    }
  }
}
