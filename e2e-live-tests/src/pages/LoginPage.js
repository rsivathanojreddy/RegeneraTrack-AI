import { By } from "selenium-webdriver";
import { BasePage } from "../core/basePage.js";

export class LoginPage extends BasePage {
  locators = {
    brandTitle: By.xpath("//h1[contains(., 'RegeneraTrack')]"),
    subtitle: By.xpath("//h2[contains(., 'Know whether the defect will regenerate')]"),
    signInTab: By.xpath("//button[contains(., 'Sign In')]"),
    registerTab: By.xpath("//button[contains(., 'Register')]"),
    smsTab: By.xpath("//button[contains(., 'SMS')]"),
    emailInput: By.xpath("//input[@type='email']"),
    passwordInput: By.xpath("//input[@placeholder='••••••••••••']"),
    passwordFieldGeneric: By.xpath("//input[@type='password' or @placeholder='••••••••••••']"),
    showPwdBtn: By.xpath("//button[normalize-space()='Show']"),
    hidePwdBtn: By.xpath("//button[normalize-space()='Hide']"),
    fullNameInput: By.xpath("//input[@placeholder='Dr. Arjun Menon']"),
    roleSelect: By.xpath("//select"),
    phoneInput: By.xpath("//input[@type='tel']"),
    sendSmsBtn: By.xpath("//button[contains(., 'Send Verification Code')]"),
    forgotPwdBtn: By.xpath("//button[contains(., 'Forgot password?')]"),
    resetModalTitle: By.xpath("//h3[contains(., 'Reset Password')]"),
    resetCancelBtn: By.xpath("//button[normalize-space()='Cancel']"),
    submitBtn: By.xpath("//button[@type='submit']"),
    googleSsoBtn: By.xpath("//button[contains(., 'Continue with institutional SSO')]"),
  };

  async openLogin() {
    await this.open();
    await this.waitVisible(this.locators.brandTitle);
  }

  async verifyBrandingAndTabs() {
    await this.waitVisible(this.locators.brandTitle);
    await this.waitVisible(this.locators.subtitle);
    await this.waitVisible(this.locators.signInTab);
    await this.waitVisible(this.locators.registerTab);
    await this.waitVisible(this.locators.smsTab);
    await this.waitVisible(this.locators.googleSsoBtn);
  }

  async switchToRegisterTab() {
    await this.click(this.locators.registerTab);
    await this.waitVisible(this.locators.fullNameInput);
    await this.waitVisible(this.locators.roleSelect);
  }

  async switchToSmsTab() {
    await this.click(this.locators.smsTab);
    await this.waitVisible(this.locators.phoneInput);
    await this.waitVisible(this.locators.sendSmsBtn);
  }

  async switchToSignInTab() {
    await this.click(this.locators.signInTab);
  }

  async togglePasswordVisibility() {
    const input = await this.waitVisible(this.locators.passwordInput);
    const initial = await input.getAttribute("type");
    await this.click(this.locators.showPwdBtn);
    const shown = await input.getAttribute("type");
    await this.click(this.locators.hidePwdBtn);
    const hidden = await input.getAttribute("type");
    return { initial, shown, hidden };
  }

  async openAndCloseForgotModal() {
    await this.click(this.locators.forgotPwdBtn);
    await this.waitVisible(this.locators.resetModalTitle);
    await this.click(this.locators.resetCancelBtn);
  }

  async signIn(email, password) {
    await this.type(this.locators.emailInput, email);
    await this.type(this.locators.passwordFieldGeneric, password);
    await this.click(this.locators.submitBtn);
  }
}
