import { By } from "selenium-webdriver";
import { BasePage } from "../core/basePage.js";

export class PredictionPage extends BasePage {
  locators = {
    heading: By.xpath("//h2[contains(., 'Multimodal AI Prediction Engine')]"),
    runBtn: By.xpath("//button[contains(., 'Execute Multimodal AI Inference Pipeline')]"),
  };

  async executeInference() {
    if (!(await this.currentPath()).includes("/prediction")) {
      await this.navigateSpa("/prediction");
    }
    await this.waitVisible(this.locators.heading);
    await this.click(this.locators.runBtn);
    await this.waitUrlContains("/result", 25000);
  }
}

export class ResultPage extends BasePage {
  locators = {
    heading: By.xpath("//h2[contains(., 'Periodontal Regeneration Outcome Results')]"),
    reportHubBtn: By.xpath("//button[contains(., 'Report Hub')]"),
    pdfBtn: By.xpath("//button[contains(., 'Download Medical PDF')]"),
  };

  async verifyOutcomeAndOpenReports() {
    await this.waitVisible(this.locators.heading);
    await this.waitVisible(this.locators.pdfBtn);
    const body = await this.bodyText();
    if (!body.includes("%")) throw new Error("Expected probability percentage on Result page");
    await this.click(this.locators.reportHubBtn);
    await this.waitUrlContains("/reports", 15000);
  }
}

export class ReportsAndHistoryPages extends BasePage {
  locators = {
    reportsHeading: By.xpath("//h2[contains(., 'Medical Report Center')]"),
    printBtn: By.xpath("//button[contains(., 'Print Report')]"),
    downloadPdfBtn: By.xpath("//button[contains(., 'Download Official PDF')]"),
    historyHeading: By.xpath("//h2[contains(., 'Prediction History & Timeline')]"),
    timelineTitle: By.xpath("//*[contains(., 'Longitudinal Prediction Timeline')]"),
    settingsHeading: By.xpath("//h2[contains(., 'Platform Settings & Security')]"),
  };

  async verifyReports() {
    await this.waitVisible(this.locators.reportsHeading);
    await this.waitVisible(this.locators.printBtn);
    await this.waitVisible(this.locators.downloadPdfBtn);
  }

  async verifyHistory() {
    await this.navigateSpa("/history");
    await this.waitVisible(this.locators.historyHeading);
    await this.waitVisible(this.locators.timelineTitle);
  }

  async verifyAnalyticsOrGuard() {
    await this.navigateSpa("/analytics");
    await this.sleep(600);
    const text = await this.bodyText();
    if (!text.includes("Export CSV") && !text.includes("403 Access Denied")) {
      throw new Error("Expected Executive Analytics or 403 Access Denied guard");
    }
  }

  async verifySettings() {
    await this.navigateSpa("/settings");
    await this.waitVisible(this.locators.settingsHeading);
  }
}
