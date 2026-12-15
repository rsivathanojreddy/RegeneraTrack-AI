import { until } from "selenium-webdriver";

export class BasePage {
  constructor(ctx) {
    this.ctx = ctx;
    this.driver = ctx.driver;
    this.config = ctx.config;
  }

  buildUrl(routePath = "") {
    const clean = routePath.replace(/^\/+/, "");
    return `${this.config.baseUrl}${clean}`;
  }

  async open(routePath = "") {
    const target = this.buildUrl(routePath);
    await this.driver.get(target);
    await this.waitReady();
    await this.waitReactMounted();
  }

  async navigateSpa(routePath) {
    const basePathname = new URL(this.config.baseUrl).pathname.replace(/\/$/, "");
    const cleanRoute = routePath.startsWith("/") ? routePath : `/${routePath}`;
    const fullPath = `${basePathname}${cleanRoute}`;
    await this.driver.executeScript(
      "window.history.pushState({}, '', arguments[0]); window.dispatchEvent(new PopStateEvent('popstate'));",
      fullPath
    );
    await this.sleep(500);
  }

  async waitReady() {
    await this.driver.wait(
      async () => (await this.driver.executeScript("return document.readyState")) === "complete",
      this.config.explicitWaitMs,
      "Document failed to reach readyState=complete"
    );
  }

  async waitReactMounted() {
    await this.driver.wait(
      async () =>
        (await this.driver.executeScript("return document.getElementById('root')?.innerHTML.length || 0;")) > 50,
      this.config.explicitWaitMs,
      "React #root did not render content"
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

  async click(locator) {
    const el = await this.waitVisible(locator);
    await this.driver.executeScript("arguments[0].scrollIntoView({block: 'center'});", el);
    await this.driver.wait(until.elementIsEnabled(el), this.config.explicitWaitMs);
    await el.click();
    return el;
  }

  async type(locator, text, clear = true) {
    const el = await this.waitVisible(locator);
    await this.driver.executeScript("arguments[0].scrollIntoView({block: 'center'});", el);
    if (clear) await el.clear();
    await el.sendKeys(text);
    return el;
  }

  async currentUrl() {
    return String(await this.driver.getCurrentUrl());
  }

  async currentPath() {
    return String(await this.driver.executeScript("return window.location.pathname + window.location.search;"));
  }

  async waitUrlContains(fragment, timeoutMs = this.config.explicitWaitMs) {
    await this.driver.wait(
      async () => (await this.currentPath()).includes(fragment),
      timeoutMs,
      `Expected path to contain '${fragment}'`
    );
  }

  async bodyText() {
    return String(await this.driver.executeScript("return document.body ? document.body.innerText : '';"));
  }

  async setViewport(width, height) {
    await this.driver.manage().window().setRect({ width, height });
  }

  async hasNoHorizontalOverflow() {
    return Boolean(
      await this.driver.executeScript("return document.documentElement.scrollWidth <= window.innerWidth;")
    );
  }

  async sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
