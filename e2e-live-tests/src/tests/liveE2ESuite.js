import assert from "node:assert/strict";
import os from "node:os";
import { createSampleCbctFile } from "../core/driverFactory.js";
import { BiomarkersPage, ClinicalDataPage, UploadCBCTPage } from "../pages/ClinicalWorkflowPages.js";
import { DashboardPage, SidebarComponent } from "../pages/DashboardPage.js";
import { LoginPage } from "../pages/LoginPage.js";
import { PatientsPage } from "../pages/PatientsPage.js";
import { PredictionPage, ReportsAndHistoryPages, ResultPage } from "../pages/PredictionReportsPages.js";

class SkipCaseError extends Error {
  constructor(message) {
    super(message);
    this.name = "SkipCaseError";
  }
}

export class LiveGitHubPagesE2ESuite {
  constructor(ctx) {
    this.ctx = ctx;
    this.config = ctx.config;
    this.authenticated = false;
    this.uniqueSuffix = String(Date.now()).slice(-6);

    this.loginPage = new LoginPage(ctx);
    this.dashboardPage = new DashboardPage(ctx);
    this.sidebar = new SidebarComponent(ctx);
    this.patientsPage = new PatientsPage(ctx);
    this.uploadCbctPage = new UploadCBCTPage(ctx);
    this.clinicalPage = new ClinicalDataPage(ctx);
    this.biomarkersPage = new BiomarkersPage(ctx);
    this.predictionPage = new PredictionPage(ctx);
    this.resultPage = new ResultPage(ctx);
    this.reportsHistory = new ReportsAndHistoryPages(ctx);
  }

  buildCases() {
    return [
      this.def("LIVE-001", "Deployment", "Live URL", "Verify Live GitHub Pages Deployment Returns HTTP 200", async () => {
        const resp = await fetch(this.config.baseUrl);
        assert.equal(resp.status, 200, `Expected HTTP 200 from ${this.config.baseUrl}, got ${resp.status}`);
        const html = await resp.text();
        assert.ok(html.includes('<div id="root">'), "Deployed HTML missing React #root mount");
        return `HTTP 200 OK (${html.length} bytes)`;
      }),
      this.def("LIVE-002", "Bootstrap", "/login", "Load Live App & Verify React SPA Mounts Cleanly", async () => {
        await this.loginPage.openLogin();
        const title = await this.ctx.driver.getTitle();
        assert.ok(title.includes("RegeneraTrack"), `Unexpected document title: ${title}`);
        return `Mounted live app '${title}' at ${await this.loginPage.currentUrl()}`;
      }, true),
      this.def("LIVE-003", "UI/UX", "Assets", "Verify Zero Failed Static Assets (JS/CSS/Favicon)", async () => {
        const broken = await this.ctx.driver.executeScript(
          "return performance.getEntriesByType('resource').filter(r => r.responseStatus >= 400).map(r => r.name);"
        );
        assert.equal(broken.length, 0, `Broken assets: ${broken.join(", ")}`);
        return "All deployed assets loaded without >=400 HTTP errors";
      }),
      this.def("LIVE-004", "UI/UX", "Responsive", "Verify Desktop & Mobile Viewport Layout Without Overflow", async () => {
        await this.loginPage.setViewport(390, 844);
        assert.equal(await this.loginPage.hasNoHorizontalOverflow(), true, "Mobile horizontal overflow detected");
        await this.loginPage.setViewport(1440, 900);
        assert.equal(await this.loginPage.hasNoHorizontalOverflow(), true, "Desktop horizontal overflow detected");
        return "390x844 and 1440x900 viewports fit without horizontal scroll";
      }, true),
      this.def("LIVE-005", "Authentication", "/login", "Verify Branding, Sign In/Register/SMS Tabs & Google SSO", async () => {
        await this.loginPage.verifyBrandingAndTabs();
        return "Login branding, 3 auth tabs, and Google SSO button verified";
      }),
      this.def("LIVE-006", "Authentication", "/login (Register)", "Verify Register Tab Fields & Role Designation Buttons", async () => {
        await this.loginPage.switchToRegisterTab();
        await this.loginPage.switchToSignInTab();
        return "Register tab and doctor/researcher toggles verified";
      }),
      this.def("LIVE-007", "Authentication", "/login (SMS)", "Verify Phone / SMS OTP Tab Controls", async () => {
        await this.loginPage.switchToSmsTab();
        await this.loginPage.switchToSignInTab();
        return "SMS OTP phone input and Send SMS Code button verified";
      }),
      this.def("LIVE-008", "UI/UX", "/login", "Verify Show / Hide Password Toggle & Forgot Password Modal", async () => {
        const res = await this.loginPage.togglePasswordVisibility();
        assert.equal(res.initial, "password");
        assert.equal(res.shown, "text");
        assert.equal(res.hidden, "password");
        await this.loginPage.openAndCloseForgotModal();
        return "Password visibility toggle and Reset Password modal verified";
      }),
      this.def("LIVE-009", "Validation", "/login", "Verify Invalid Login Rejection & Route Protection", async () => {
        await this.loginPage.signIn("invalid.live@regeneratrack.ai", "WrongPass123!");
        await this.loginPage.sleep(2000);
        assert.ok((await this.loginPage.currentPath()).includes("/login"));
        await this.loginPage.navigateSpa("/patients");
        await this.loginPage.waitUrlContains("/login");
        return "Invalid login rejected and /patients redirected to /login";
      }, true),
      this.def("LIVE-010", "Authentication", "/login -> /", "Sign In with Live Verified Credentials", async () => {
        if (!this.config.testEmail || !this.config.testPassword) {
          throw new SkipCaseError("E2E_TEST_EMAIL and E2E_TEST_PASSWORD secrets not configured.");
        }
        await this.loginPage.openLogin();
        await this.loginPage.signIn(this.config.testEmail, this.config.testPassword);
        await this.ctx.driver.wait(async () => !(await this.loginPage.currentPath()).includes("/login"), 25000);
        this.authenticated = true;
        return `Signed in to live site as ${this.config.testEmail}`;
      }, true),
      this.def("LIVE-011", "Dashboard", "/", "Verify Dashboard KPI Cards, Banner & Theme Toggle", async () => {
        this.requireAuth();
        await this.dashboardPage.verifyDashboardLoaded();
        const t1 = await this.sidebar.toggleTheme();
        const t2 = await this.sidebar.toggleTheme();
        assert.notEqual(t1, t2);
        return `Dashboard KPIs verified; theme toggled ${t1} -> ${t2}`;
      }, true),
      this.def("LIVE-012", "Patient Management", "/patients", "Verify Patient Directory Search & Register Patient", async () => {
        this.requireAuth();
        await this.patientsPage.openDirectoryAndSearch("Thanoj");
        const nextRoute = await this.patientsPage.registerPatient({
          fullName: `Live Pages Patient ${this.uniqueSuffix}`,
        });
        return `Registered patient -> ${nextRoute}`;
      }, true),
      this.def("LIVE-013", "Clinical Pipeline", "/upload-cbct -> /prediction", "Execute CBCT Defect Analysis & Optional Clinical/Biomarker Entry", async () => {
        this.requireAuth();
        const png = createSampleCbctFile(os.tmpdir());
        await this.uploadCbctPage.uploadScanAndProceed(png);
        await this.clinicalPage.submitMeasurements();
        await this.biomarkersPage.submitAssays();
        return "Completed CBCT Defect Analysis -> Clinical -> Biomarkers pipeline on live site";
      }, true),
      this.def("LIVE-014", "AI Prediction & Reports", "/prediction -> /reports", "Execute AI Inference, Verify Result & Open Report Hub", async () => {
        this.requireAuth();
        await this.predictionPage.executeInference();
        await this.resultPage.verifyOutcomeAndOpenReports();
        await this.reportsHistory.verifyReports();
        return "AI Inference -> Result -> Medical Report Center verified";
      }, true),
      this.def("LIVE-015", "History, Analytics & Logout", "/history -> /login", "Verify History, Analytics/RBAC, Settings & Logout", async () => {
        this.requireAuth();
        await this.reportsHistory.verifyHistory();
        await this.reportsHistory.verifyAnalyticsOrGuard();
        await this.reportsHistory.verifySettings();
        await this.sidebar.logout();
        this.authenticated = false;
        return "Verified History, Analytics/RBAC, Settings, and Logout";
      }, true),
    ];
  }

  def(testId, module, screen, testName, fn, captureOnPass = false) {
    return { testId, module, screen, testName, fn, captureOnPass };
  }

  requireAuth() {
    if (!this.authenticated) {
      throw new SkipCaseError("Requires E2E_TEST_EMAIL and E2E_TEST_PASSWORD secrets.");
    }
  }

  async runAll() {
    const results = [];
    for (const item of this.buildCases()) {
      const start = performance.now();
      let status = "PASS";
      let actualResult = "";
      let errorDetails = "";
      let screenshotPath = "";

      this.ctx.log(`START ${item.testId} - ${item.testName}`);
      try {
        actualResult = await item.fn();
        if (item.captureOnPass && this.ctx.driver) {
          screenshotPath = await this.ctx.saveScreenshot(item.testId, "pass");
        }
        this.ctx.log(`PASS  ${item.testId}: ${actualResult}`);
      } catch (err) {
        if (err instanceof SkipCaseError) {
          status = "SKIP";
          actualResult = err.message;
          this.ctx.log(`SKIP  ${item.testId}: ${actualResult}`);
        } else {
          status = "FAIL";
          actualResult = err.message;
          errorDetails = err.stack || String(err);
          if (this.ctx.driver) screenshotPath = await this.ctx.saveScreenshot(item.testId, "fail");
          this.ctx.log(`FAIL  ${item.testId}: ${actualResult}`);
        }
      }

      results.push({
        testId: item.testId,
        module: item.module,
        screen: item.screen,
        testName: item.testName,
        status,
        durationSec: Number(((performance.now() - start) / 1000).toFixed(2)),
        actualResult,
        screenshotPath,
        errorDetails,
        timestamp: new Date().toISOString(),
      });
    }
    return results;
  }
}
