import { By } from "selenium-webdriver";
import { BasePage } from "../core/basePage.js";

export class DashboardPage extends BasePage {
  locators = {
    fusionBanner: By.xpath("//h2[contains(., 'Surgical worklist')]"),
    heading: By.xpath("//h1[contains(., 'Good')]"),
    totalPatientsCard: By.xpath("//*[contains(., 'Awaiting baseline data')]"),
    successRateCard: By.xpath("//*[contains(., 'Mean predicted success')]"),
    predictionsCard: By.xpath("//*[contains(., 'Predictions this month')]"),
    launchPipelineBtn: By.xpath("//button[contains(., 'New case')]"),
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
    await this.waitUrlContains("/patients/register");
  }
}

export class SidebarComponent extends BasePage {
  locators = {
    themeToggleBtn: By.xpath("//button[@title='Toggle Light / Dark Mode']"),
    logoutBtn: By.xpath("//button[@title='Logout Session']"),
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
