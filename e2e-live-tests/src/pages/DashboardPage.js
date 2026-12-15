import { By } from "selenium-webdriver";
import { BasePage } from "../core/basePage.js";

export class DashboardPage extends BasePage {
  locators = {
    fusionBanner: By.xpath("//*[contains(., 'RegeneraTrack Hybrid Fusion Engine v2.5 Active')]"),
    heading: By.xpath("//*[contains(., 'Periodontal Regeneration AI Predictor')]"),
    totalPatientsCard: By.xpath("//*[contains(., 'Total Patients')]"),
    successRateCard: By.xpath("//*[contains(., 'Avg Success Rate')]"),
    predictionsCard: By.xpath("//*[contains(., 'Total Predictions')]"),
    launchPipelineBtn: By.xpath("//button[contains(., 'Launch Prediction Pipeline')]"),
  };

  async verifyDashboardLoaded() {
    await this.waitVisible(this.locators.fusionBanner);
    await this.waitVisible(this.locators.heading);
    await this.waitVisible(this.locators.totalPatientsCard);
    await this.waitVisible(this.locators.successRateCard);
    await this.waitVisible(this.locators.predictionsCard);
  }

  async clickLaunchPipeline() {
    await this.click(this.locators.launchPipelineBtn);
    await this.waitUrlContains("/prediction");
  }
}

export class SidebarComponent extends BasePage {
  locators = {
    themeToggleBtn: By.xpath("//button[@title='Toggle Light / Dark Mode']"),
    logoutBtn: By.xpath("//button[contains(., 'Logout Session')]"),
  };

  async toggleTheme() {
    await this.click(this.locators.themeToggleBtn);
    return String(await this.driver.executeScript("return localStorage.getItem('theme');"));
  }

  async logout() {
    await this.click(this.locators.logoutBtn);
    await this.waitUrlContains("/login");
  }
}
