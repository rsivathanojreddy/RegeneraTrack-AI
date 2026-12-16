import { By } from "selenium-webdriver";
import { BasePage } from "../core/basePage.js";

export class PatientsPage extends BasePage {
  locators = {
    directoryHeading: By.xpath("//h1[contains(., 'Patient registry')]"),
    searchInput: By.xpath("//input[@placeholder='Search by name, ID or tooth']"),
    registerHeading: By.xpath("//h1[contains(., 'New case intake')]"),
    fullNameInput: By.name("full_name"),
    ageInput: By.name("age"),
    toothInput: By.name("tooth_number"),
    submitBtn: By.xpath("//button[contains(., 'Generate prediction')]"),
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

  async registerPatient({ fullName, age = "42 · Female" }) {
    await this.navigateSpa("/patients/register");
    await this.waitVisible(this.locators.registerHeading);
    await this.type(this.locators.fullNameInput, fullName);
    await this.type(this.locators.ageInput, age);
    await this.type(this.locators.toothInput, "36");
    await this.click(this.locators.submitBtn);
    await this.waitUrlContains("/upload-cbct", 25000);
    return this.currentPath();
  }
}
