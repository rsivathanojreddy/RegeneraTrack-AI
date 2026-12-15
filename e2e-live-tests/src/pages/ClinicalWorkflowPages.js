import { By } from "selenium-webdriver";
import { BasePage } from "../core/basePage.js";

export class UploadCBCTPage extends BasePage {
  locators = {
    heading: By.xpath("//h2[contains(., 'CBCT Scan Image Module')]"),
    fileInput: By.xpath("//input[@type='file']"),
    proceedBtn: By.xpath("//button[contains(., 'Save CBCT & Proceed to Clinical Data')]"),
  };

  async uploadScanAndProceed(filePath) {
    if (!(await this.currentPath()).includes("/upload-cbct")) {
      await this.navigateSpa("/upload-cbct");
    }
    await this.waitVisible(this.locators.heading);
    const fi = await this.waitPresent(this.locators.fileInput);
    await fi.sendKeys(filePath);
    await this.click(this.locators.proceedBtn);
    await this.waitUrlContains("/clinical-data", 25000);
  }
}

export class ClinicalDataPage extends BasePage {
  locators = {
    heading: By.xpath("//h2[contains(., 'Clinical Parameters Entry')]"),
    pocketDepthInput: By.name("pocket_depth"),
    calInput: By.name("clinical_attachment_loss"),
    toothInput: By.name("tooth_number"),
    submitBtn: By.xpath("//button[@type='submit']"),
  };

  async submitMeasurements() {
    if (!(await this.currentPath()).includes("/clinical-data")) {
      await this.navigateSpa("/clinical-data");
    }
    await this.waitVisible(this.locators.heading);
    await this.type(this.locators.pocketDepthInput, "6.2");
    await this.type(this.locators.calInput, "6.8");
    await this.type(this.locators.toothInput, "14");
    await this.click(this.locators.submitBtn);
    await this.waitUrlContains("/biomarkers", 25000);
  }
}

export class BiomarkersPage extends BasePage {
  locators = {
    heading: By.xpath("//h2[contains(., 'Biomarker Laboratory Profile')]"),
    il6Input: By.name("il_6"),
    mmp8Input: By.name("mmp_8"),
    vitDInput: By.name("vitamin_d"),
    submitBtn: By.xpath("//button[@type='submit']"),
  };

  async submitAssays() {
    if (!(await this.currentPath()).includes("/biomarkers")) {
      await this.navigateSpa("/biomarkers");
    }
    await this.waitVisible(this.locators.heading);
    await this.type(this.locators.il6Input, "4.2");
    await this.type(this.locators.mmp8Input, "88.0");
    await this.type(this.locators.vitDInput, "34.0");
    await this.click(this.locators.submitBtn);
    await this.waitUrlContains("/prediction", 25000);
  }
}
