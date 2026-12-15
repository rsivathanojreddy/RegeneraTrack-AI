import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { Builder } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { LOGS_DIR, RESULTS_ROOT, SCREENSHOTS_DIR } from "../config/env.js";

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

export function createSampleCbctFile(targetDir) {
  fs.mkdirSync(targetDir, { recursive: true });
  const filePath = path.join(targetDir, "sample_cbct_live.png");
  if (!fs.existsSync(filePath)) {
    const raw = [];
    for (let y = 0; y < 16; y += 1) {
      raw.push(0);
      for (let x = 0; x < 16; x += 1) {
        const val = (x * 16 + y * 8) % 256;
        raw.push(val, val, val);
      }
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(16, 0);
    ihdr.writeUInt32BE(16, 4);
    ihdr[8] = 8;
    ihdr[9] = 2;
    const idat = zlib.deflateSync(Buffer.from(raw));
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      pngChunk("IHDR", ihdr),
      pngChunk("IDAT", idat),
      pngChunk("IEND", Buffer.alloc(0)),
    ]);
    fs.writeFileSync(filePath, png);
  }
  return filePath;
}

export class DriverContext {
  constructor(config) {
    this.config = config;
    this.driver = null;
    this.logs = [];
  }

  log(message) {
    const line = `[${new Date().toISOString()}] ${message}`;
    this.logs.push(line);
    console.log(line);
  }

  async start() {
    const options = new chrome.Options();
    if (this.config.headless) {
      options.addArguments("--headless=new");
    }
    options.addArguments(
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--window-size=1440,900"
    );

    this.driver = await new Builder().forBrowser("chrome").setChromeOptions(options).build();
    await this.driver.manage().setTimeouts({ implicit: 3000, pageLoad: 30000 });
    this.log(`Started Chrome WebDriver (headless=${this.config.headless}) targeting ${this.config.baseUrl}`);
    return this.driver;
  }

  async stop() {
    if (this.driver) {
      try {
        await this.driver.quit();
        this.log("Closed Chrome WebDriver session");
      } catch {
        // Ignore teardown errors
      } finally {
        this.driver = null;
      }
    }
  }

  async saveScreenshot(testId, label = "") {
    if (!this.driver) return "";
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const file = `${stamp}_${testId}${label ? `_${label}` : ""}.png`;
    const absPath = path.join(SCREENSHOTS_DIR, file);
    try {
      const b64 = await this.driver.takeScreenshot();
      fs.writeFileSync(absPath, b64, "base64");
      return path.relative(RESULTS_ROOT, absPath).replace(/\\/g, "/");
    } catch {
      return "";
    }
  }

  flushLogFile() {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
    const logPath = path.join(LOGS_DIR, "selenium-execution.log");
    fs.writeFileSync(logPath, this.logs.join("\n") + "\n", "utf-8");
    return logPath;
  }
}
