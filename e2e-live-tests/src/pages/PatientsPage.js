import { By } from "selenium-webdriver";
import { BasePage } from "../core/basePage.js";

export class PatientsPage extends BasePage {
  locators = {
    directoryHeading: By.xpath("//h2[contains(., 'Patient Directory')]"),
    searchInput: By.xpath("//input[@placeholder='Search by name, email, or Patient ID...']"),
    registerHeading: By.xpath("//h2[contains(., 'Register New Patient')]"),
    fullNameInput: By.name("full_name"),
    ageInput: By.name("age"),
    emailInput: By.name("email"),
    phoneInput: By.name("phone"),
    historyInput: By.name("medical_history"),
    submitBtn: By.xpath("//button[@type='submit']"),
  };

  async openDirectoryAndSearch(query) {
    await this.navigateSpa("/patients");
    await this.waitVisible(this.locators.directoryHeading);
    const input = await this.waitVisible(this.locators.searchInput);
    await input.clear();
    await input.sendKeys(query);
    await this.sleep(400);
    await input.clear();
  }

  async registerPatient({ fullName, age = "42", email = "live.e2e@regeneratrack.ai" }) {
    await this.navigateSpa("/patients/register");
    await this.waitVisible(this.locators.registerHeading);
    await this.type(this.locators.fullNameInput, fullName);
    await this.type(this.locators.ageInput, age);
    await this.type(this.locators.emailInput, email);
    await this.type(this.locators.phoneInput, "+15550192834");
    await this.type(this.locators.historyInput, "Live GitHub Pages E2E clinical workflow.");
    await this.click(this.locators.submitBtn);
    await this.waitUrlContains("/upload-cbct", 25000);
    return this.currentPath();
  }
}
