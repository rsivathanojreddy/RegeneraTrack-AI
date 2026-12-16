import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { Builder, By, until } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import edge from "selenium-webdriver/edge.js";
import { SCREENSHOTS_DIR, SELENIUM_TESTS_DIR, TEST_DATA_DIR } from "./config.js";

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
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // RGB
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

export class WebSeleniumManager {
  constructor(config) {
    this.config = config;
    this.driver = null;
  }

  async start() {
    if (this.config.browser === "edge") {
      const options = new edge.Options();
      if (this.config.headless) options.addArguments("--headless=new");
      options.addArguments("--window-size=1440,900", "--disable-gpu", "--no-sandbox");
      this.driver = await new Builder().forBrowser("MicrosoftEdge").setEdgeOptions(options).build();
    } else {
      const options = new chrome.Options();
      if (this.config.headless) options.addArguments("--headless=new");
      options.addArguments("--window-size=1440,900", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage");
      this.driver = await new Builder().forBrowser("chrome").setChromeOptions(options).build();
    }
    await this.driver.manage().setTimeouts({ implicit: 3000, pageLoad: 30000 });
    return this.driver;
  }

  async stop() {
    if (this.driver) {
      try {
        await this.driver.quit();
      } catch {
        // Ignore quit errors on teardown
      } finally {
        this.driver = null;
      }
    }
  }

  async open(routePath = "/") {
    const url = routePath.startsWith("http") ? routePath : `${this.config.baseUrl}${routePath}`;
    await this.driver.get(url);
    await this.waitDocumentReady();
  }

  async navigateSpa(routePath) {
    await this.driver.executeScript(
      "window.history.pushState({}, '', arguments[0]); window.dispatchEvent(new PopStateEvent('popstate'));",
      routePath
    );
    await this.sleep(500);
  }

  async waitDocumentReady() {
    await this.driver.wait(
      async () => (await this.driver.executeScript("return document.readyState")) === "complete",
      this.config.explicitWaitMs,
      "Document did not reach readyState=complete"
    );
  }

  async waitVisible(locator, timeoutMs = this.config.explicitWaitMs) {
    const el = await this.driver.wait(until.elementLocated(locator), timeoutMs);
    await this.driver.wait(until.elementIsVisible(el), timeoutMs);
    return el;
  }

  async waitPresent(locator, timeoutMs = this.config.explicitWaitMs) {
    return this.driver.wait(until.elementLocated(locator), timeoutMs);
  }

  async click(locator, timeoutMs = this.config.explicitWaitMs) {
    const el = await this.waitVisible(locator, timeoutMs);
    await this.driver.executeScript("arguments[0].scrollIntoView({block: 'center'});", el);
    await this.driver.wait(until.elementIsEnabled(el), timeoutMs);
    await el.click();
    return el;
  }

  async fill(locator, text, clear = true, timeoutMs = this.config.explicitWaitMs) {
    const el = await this.waitVisible(locator, timeoutMs);
    await this.driver.executeScript("arguments[0].scrollIntoView({block: 'center'});", el);
    if (clear) await el.clear();
    await el.sendKeys(text);
    return el;
  }

  async waitUrlContains(fragment, timeoutMs = this.config.explicitWaitMs) {
    await this.driver.wait(
      async () => (await this.currentRoute()).includes(fragment),
      timeoutMs,
      `Expected route to contain '${fragment}'`
    );
  }

  async currentRoute() {
    return String(await this.driver.executeScript("return window.location.pathname + window.location.search;"));
  }

  async bodyText() {
    return String(await this.driver.executeScript("return document.body ? document.body.innerText : '';"));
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
    try {
      const base64Img = await this.driver.takeScreenshot();
      fs.writeFileSync(outPath, base64Img, "base64");
      return path.relative(SELENIUM_TESTS_DIR, outPath);
    } catch {
      return "";
    }
  }
}

export { By };
