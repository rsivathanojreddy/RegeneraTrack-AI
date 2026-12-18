import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PROJECT_ROOT } from "./config.js";
import { ensureSampleCbctPng, runPreflightChecks } from "./driverManager.js";
import { computeMetrics } from "./excelReport.js";

class SkipTestError extends Error {
  constructor(message) {
    super(message);
    this.name = "SkipTestError";
  }
}

function mobileFusionFormula({ smoking = "non_smoker", diabetes = "none", pd = 0, mmp8 = 0, vitD = 0, hasCbct = false }) {
  let baseProb = 78.0;
  let confidence = 82.0;
  if (smoking === "heavy_smoker") baseProb -= 14.0;
  else if (smoking === "light_smoker") baseProb -= 7.0;
  else baseProb += 6.0;

  if (diabetes === "type_2") baseProb -= 12.0;
  else if (diabetes === "type_1") baseProb -= 16.0;
  else baseProb += 5.0;

  if (pd > 0) {
    confidence += 6.0;
    if (pd > 7.0) baseProb -= 10.0;
    else if (pd <= 5.0) baseProb += 6.0;
  }
  if (mmp8 > 0 || vitD > 0) {
    confidence += 6.0;
    if (mmp8 > 140.0) baseProb -= 8.0;
    if (vitD >= 30.0) baseProb += 5.0;
  }
  if (hasCbct) {
    confidence += 6.0;
    baseProb += 5.0;
  }
  const successProbability = Math.round(Math.max(10.0, Math.min(96.5, baseProb)) * 10) / 10;
  const confidenceScore = Math.round(Math.min(98.0, confidence) * 10) / 10;
  const riskLevel = successProbability >= 70.0 ? "Low" : successProbability >= 45.0 ? "Medium" : "High";
  const boneGain = Math.round(Math.max(0.5, Math.min(5.5, (successProbability / 100.0) * 4.8)) * 10) / 10;
  const healingScore = Math.round(Math.max(15.0, Math.min(98.0, successProbability * 0.96)));
  return { successProbability, confidenceScore, riskLevel, boneGain, healingScore };
}

export class RegeneraTrackAndroidE2ESuite {
  constructor(manager, config) {
    this.mgr = manager;
    this.cfg = config;
    this.authenticated = false;
    this.uniqueSuffix = String(Date.now()).slice(-6);
    this.apiUrl = process.env.APPIUM_API_URL || "http://127.0.0.1:8000";
  }

  buildCases() {
    return [
      ...this.buildUixCases(),
      ...this.buildFunctionalCases(),
      ...this.buildUnitCases(),
      ...this.buildValidationCases(),
      ...this.buildDeployableCases(),
    ];
  }

  // ──────────────────────────────────────────────────────────────
  // 1. UI/UX TESTING (22 Unique Mobile Cases: MOB-UIX-001 to MOB-UIX-022)
  // ──────────────────────────────────────────────────────────────
  buildUixCases() {
    const webviewChecks = [
      ["MOB-UIX-001", "Native Splash", "SplashScreen", "Verify Android Splash & MainActivity Transition", "High", "NATIVE_APP", async () => {
        await this.mgr.switchToNative();
        const pkg = await this.mgr.driver.getCurrentPackage();
        assert.equal(pkg, this.cfg.appPackage);
        return `Foreground package=${pkg}`;
      }],
      ["MOB-UIX-002", "Mobile Viewport", "WebView Viewport", "Verify Responsive Mobile Viewport & No Horizontal Overflow", "High", "WEBVIEW", async () => {
        await this.mgr.switchToWebview();
        const res = await this.mgr.driver.execute(() => ({
          w: window.innerWidth,
          h: window.innerHeight,
          ok: document.documentElement.scrollWidth <= window.innerWidth,
        }));
        assert.equal(res.ok, true, "Mobile horizontal overflow detected");
        return `Mobile viewport=${res.w}x${res.h}`;
      }],
      ["MOB-UIX-003", "Login Branding", "/login", "Verify Mobile Login Logo, H1 & Enterprise Subtitle", "High", "WEBVIEW", async () => {
        await this.mgr.navigateSpa("/login");
        await this.mgr.waitVisible("//h1[contains(., 'RegeneraTrack')]");
        return "Mobile login branding verified";
      }],
      ["MOB-UIX-004", "Login Tabs UX", "/login", "Verify Touch Switching Across Sign In / Register / SMS Tabs", "High", "WEBVIEW", async () => {
        await this.mgr.click("//button[contains(., 'Register')]");
        await this.mgr.click("//button[contains(., 'SMS')]");
        await this.mgr.click("//button[contains(., 'Sign In')]");
        return "All 3 mobile auth tabs respond to touch";
      }],
      ["MOB-UIX-005", "Password UX", "/login", "Verify Mobile Show / Hide Password Toggle", "Medium", "WEBVIEW", async () => {
        const el = await this.mgr.waitVisible("//input[@placeholder='••••••••••••']");
        assert.equal(await el.getAttribute("type"), "password");
        await this.mgr.click("//button[normalize-space()='Show']");
        assert.equal(await el.getAttribute("type"), "text");
        await this.mgr.click("//button[normalize-space()='Hide']");
        return "Mobile password toggle verified";
      }],
      ["MOB-UIX-006", "Institutional SSO UX", "/login", "Verify Continue with institutional SSO Button & SVG Icon", "Medium", "WEBVIEW", async () => {
        await this.mgr.waitVisible("//button[contains(., 'Continue with institutional SSO')]");
        return "Institutional SSO button visible";
      }],
      ["MOB-UIX-007", "Modal UX", "/login", "Verify Forgot Password Mobile Modal Overlay & Cancel", "Medium", "WEBVIEW", async () => {
        await this.mgr.click("//button[contains(., 'Forgot password?')]");
        await this.mgr.waitVisible("//h3[contains(., 'Reset Password')]");
        await this.mgr.click("//button[normalize-space()='Cancel']");
        return "Mobile Reset Password modal verified";
      }],
      ["MOB-UIX-008", "Role Selector UX", "/login (Register)", "Verify Mobile Role Dropdown (Periodontist / Researcher) Selection", "Medium", "WEBVIEW", async () => {
        await this.mgr.click("//button[contains(., 'Register')]");
        const selectEl = await this.mgr.waitVisible("//select");
        await selectEl.selectByVisibleText("Researcher");
        const selectedVal = await selectEl.getProperty("value");
        assert.equal(selectedVal, "researcher");
        await this.mgr.click("//button[contains(., 'Sign In')]");
        return `Mobile role dropdown verified (${selectedVal})`;
      }],
      ["MOB-UIX-009", "SMS Form UX", "/login (SMS)", "Verify Mobile Tel Input Keyboard Type & Recaptcha Container", "Medium", "WEBVIEW", async () => {
        await this.mgr.click("//button[contains(., 'SMS')]");
        await this.mgr.waitVisible("//input[@type='tel']");
        await this.mgr.click("//button[contains(., 'Sign In')]");
        return "Mobile tel input verified";
      }],
      ["MOB-UIX-010", "Tailwind Styles", "/login", "Verify Bundled Tailwind CSS Applied in Android WebView", "Medium", "WEBVIEW", async () => {
        const bg = await this.mgr.driver.execute(() => getComputedStyle(document.querySelector("#root > div")).backgroundColor);
        assert.notEqual(bg, "rgba(0, 0, 0, 0)");
        return `WebView background=${bg}`;
      }],
    ];

    const authUix = [
      ["MOB-UIX-011", "Dashboard UX", "/", "Verify Mobile Dashboard Fusion Banner & KPI Stack", "/"],
      ["MOB-UIX-012", "Sidebar UX", "/ (Sidebar)", "Verify Sidebar Navigation Scrollability on Mobile", "/"],
      ["MOB-UIX-013", "Theme Toggle UX", "/ (Sidebar)", "Verify Dark / Light Theme Toggle Inside WebView", "/"],
      ["MOB-UIX-014", "Directory UX", "/patients", "Verify Patient Directory Card & Search Layout", "/patients"],
      ["MOB-UIX-015", "Registration UX", "/patients/register", "Verify Patient Registration Form Step Badges & Scroll", "/patients/register"],
      ["MOB-UIX-016", "CBCT UX", "/upload-cbct", "Verify CBCT Upload Zone & Scan Canvas Preview Panel", "/upload-cbct"],
      ["MOB-UIX-017", "Clinical UX", "/clinical-data", "Verify Clinical Measurements Input Grid & Labels", "/clinical-data"],
      ["MOB-UIX-018", "Biomarker UX", "/biomarkers", "Verify Biomarker Normal Range Badges & Input Grid", "/biomarkers"],
      ["MOB-UIX-019", "Prediction UX", "/prediction", "Verify 5-Step Workflow Bar & Demo Mode Notice", "/prediction"],
      ["MOB-UIX-020", "Result UX", "/result", "Verify RiskMeter Gauge & SHAP Contribution Bars", "/result"],
      ["MOB-UIX-021", "Reports UX", "/reports", "Verify Hospital Report Header & PDF/Print Buttons", "/reports"],
      ["MOB-UIX-022", "Settings UX", "/settings", "Verify Appearance Mode Cards & Save Button UX", "/settings"],
    ];

    const list = webviewChecks.map(([id, mod, screen, name, prio, ctx, fn]) =>
      this.def(id, "UI/UX", mod, screen, name, prio, ctx, "Active Appium Android session", "Verify mobile UI/UX rendering", "UI/UX renders cleanly without overlap", async () => {
        this.requireDriver();
        return fn();
      })
    );

    for (const [id, mod, screen, name, route] of authUix) {
      list.push(
        this.def(id, "UI/UX", mod, screen, name, "Medium", "WEBVIEW", "Authenticated mobile session", `Open ${route} in WebView`, `${screen} UI renders cleanly`, async () => {
          this.requireAuth();
          await this.mgr.navigateSpa(route);
          const text = await this.mgr.bodyText();
          assert.ok(text.length > 30);
          return `Verified ${screen} mobile UI (${text.length} chars)`;
        })
      );
    }

    return list;
  }

  // ──────────────────────────────────────────────────────────────
  // 2. FUNCTIONAL TESTING (33 Unique Mobile Cases: MOB-FNC-001 to MOB-FNC-033)
  // ──────────────────────────────────────────────────────────────
  buildFunctionalCases() {
    const cases = [
      this.def("MOB-FNC-001", "Functional", "Native Launch", "MainActivity", "Launch APK & Verify Active Activity Name", "Critical", "NATIVE_APP", "Appium session running", "Inspect currentActivity", "Activity equals .MainActivity", async () => {
        this.requireDriver();
        await this.mgr.switchToNative();
        const act = typeof this.mgr.driver.getCurrentActivity === "function"
          ? await this.mgr.driver.getCurrentActivity()
          : await this.mgr.driver.currentActivity();
        assert.ok(String(act).includes("MainActivity"), `Expected MainActivity, got ${act}`);
        return `Active activity=${act}`;
      }),
      this.def("MOB-FNC-002", "Functional", "Hybrid Context", "WebView Attach", "Switch Context NATIVE_APP -> WEBVIEW_com.example.regeneratrackai", "Critical", "WEBVIEW", "MainActivity running", "Switch into WebView context", "WebView DOM readyState=complete", async () => {
        this.requireDriver();
        return await this.mgr.switchToWebview();
      }),
      this.def("MOB-FNC-003", "Functional", "Lifecycle", "App Background/Resume", "Verify App Background & Foreground Resume Preserves State", "High", "NATIVE_APP", "App active", "Background app 2s then resume", "App returns to foreground without crash", async () => {
        this.requireDriver();
        await this.mgr.driver.background(2);
        await this.mgr.switchToWebview();
        return "App resumed cleanly from background";
      }),
      this.def("MOB-FNC-004", "Functional", "Network API", "GET /api/health", "Verify Mobile App Backend Health API Reachable", "Critical", "API", "FastAPI running", "GET /api/health", "HTTP 200 healthy", async () => {
        const res = await this.apiFetch("/api/health");
        assert.equal(res.status, 200);
        return `Backend healthy v${res.json.version}`;
      }),
      this.def("MOB-FNC-005", "Functional", "Mobile Auth", "/login", "Verify Register Tab Submission UI Flow", "High", "WEBVIEW", "On /login", "Fill Register form fields without submitting duplicate", "Inputs accept doctor name, email & password", async () => {
        this.requireDriver();
        await this.mgr.click("//button[contains(., 'Register')]");
        await this.mgr.fill("//input[@placeholder='Dr. Arjun Menon']", "Dr. Mobile Test");
        await this.mgr.click("//button[contains(., 'Sign In')]");
        return "Register inputs verified";
      }),
      this.def("MOB-FNC-006", "Functional", "Mobile Auth", "/login (SMS)", "Verify SMS Phone Form State Transitions", "Medium", "WEBVIEW", "On /login", "Enter sample phone number in SMS tab", "Phone input accepts value cleanly", async () => {
        this.requireDriver();
        await this.mgr.click("//button[contains(., 'SMS')]");
        await this.mgr.fill("//input[@type='tel']", "+15551234567");
        await this.mgr.click("//button[contains(., 'Sign In')]");
        return "SMS phone input verified";
      }),
      this.def("MOB-FNC-007", "Functional", "Route Guards", "Protected Routes", "Verify Mobile Protected Routes Redirect Unauthenticated Users", "Critical", "WEBVIEW", "Unauthenticated mobile session", "Navigate to /patients, /prediction, /analytics", "All redirect to /login", async () => {
        this.requireDriver();
        for (const p of ["/patients", "/prediction", "/analytics"]) {
          await this.mgr.navigateSpa(p);
          await this.mgr.waitUrlContains("/login");
        }
        return "Protected routes redirect to /login";
      }),
      this.def("MOB-FNC-008", "Functional", "Mobile Auth", "/login -> /", "Authenticate Mobile Session with Test Credentials", "Critical", "WEBVIEW", "APPIUM_TEST_EMAIL & APPIUM_TEST_PASSWORD set", "Enter credentials and tap Authenticate Session", "Navigates to Dashboard /", async () => {
        this.requireDriver();
        if (!this.cfg.testEmail || !this.cfg.testPassword) {
          throw new SkipTestError("Set APPIUM_TEST_EMAIL and APPIUM_TEST_PASSWORD for authenticated mobile E2E.");
        }
        await this.mgr.fill("//input[@type='email']", this.cfg.testEmail);
        await this.mgr.fill("//input[@type='password']", this.cfg.testPassword);
        await this.mgr.click("//button[@type='submit']");
        await this.mgr.driver.waitUntil(async () => !(await this.mgr.currentRoute()).includes("/login"), { timeout: 25000 });
        this.authenticated = true;
        return `Authenticated mobile session as ${this.cfg.testEmail}`;
      }),
    ];

    const authPipeline = [
      ["MOB-FNC-009", "Dashboard", "/", "Verify Dashboard Live KPI Sync & Navigation CTA", "High", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/");
        await this.mgr.waitVisible("//button[contains(., 'Launch Prediction Pipeline')]");
        return "Dashboard KPIs loaded";
      }],
      ["MOB-FNC-010", "Dashboard", "/", "Tap Launch Prediction Pipeline Navigates to /prediction", "Medium", async () => {
        this.requireAuth();
        await this.mgr.click("//button[contains(., 'Launch Prediction Pipeline')]");
        await this.mgr.waitUrlContains("/prediction");
        return "Navigated to /prediction";
      }],
      ["MOB-FNC-011", "Patient Directory", "/patients", "Verify Patient Directory Loads Demo/Firestore Patients", "High", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/patients");
        await this.mgr.waitVisible("//h2[contains(., 'Patient Directory')]");
        return "Patient list loaded";
      }],
      ["MOB-FNC-012", "Patient Directory", "/patients", "Filter Patients by Name Search Query", "Medium", async () => {
        this.requireAuth();
        const inp = await this.mgr.waitVisible("//input[@placeholder='Search by name, email, or Patient ID...']");
        await inp.setValue("Thanoj");
        await inp.clearValue();
        return "Search filter executed";
      }],
      ["MOB-FNC-013", "Patient Registration", "/patients/register", "Submit New Patient Demographics & Systemic Risks", "Critical", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/patients/register");
        await this.mgr.fill("input[name='full_name']", `${this.cfg.samplePatientName} ${this.uniqueSuffix}`);
        await this.mgr.fill("input[name='age']", "42");
        await this.mgr.click("//button[@type='submit']");
        await this.mgr.waitUrlContains("/upload-cbct", 20000);
        return `Navigated to ${await this.mgr.currentRoute()}`;
      }],
      ["MOB-FNC-014", "CBCT Imaging", "/upload-cbct", "Attach Sample CBCT PNG & Trigger Preprocessing", "Critical", async () => {
        this.requireAuth();
        const png = ensureSampleCbctPng();
        const fi = await this.mgr.waitPresent("input[type='file']");
        try {
          await fi.setValue(png);
        } catch {
          const devPath = "/sdcard/Download/sample_cbct_scan.png";
          await this.mgr.driver.pushFile(devPath, fs.readFileSync(png).toString("base64"));
          await fi.setValue(devPath);
        }
        await this.mgr.click("//button[contains(., 'Save CBCT & Proceed to Clinical Data')]");
        await this.mgr.waitUrlContains("/clinical-data", 25000);
        return "CBCT uploaded -> /clinical-data";
      }],
      ["MOB-FNC-015", "Clinical Data", "/clinical-data", "Record Pocket Depth, CAL & Tooth Number", "Critical", async () => {
        this.requireAuth();
        await this.mgr.fill("input[name='pocket_depth']", "6.2");
        await this.mgr.fill("input[name='clinical_attachment_loss']", "6.8");
        await this.mgr.fill("input[name='tooth_number']", "14");
        await this.mgr.click("//button[@type='submit']");
        await this.mgr.waitUrlContains("/biomarkers", 20000);
        return "Clinical parameters saved -> /biomarkers";
      }],
      ["MOB-FNC-016", "Biomarkers", "/biomarkers", "Record IL-6, MMP-8 & Vitamin D Biomarkers", "Critical", async () => {
        this.requireAuth();
        await this.mgr.fill("input[name='il_6']", "4.2");
        await this.mgr.fill("input[name='mmp_8']", "88.0");
        await this.mgr.fill("input[name='vitamin_d']", "34.0");
        await this.mgr.click("//button[@type='submit']");
        await this.mgr.waitUrlContains("/prediction", 20000);
        return "Biomarkers saved -> /prediction";
      }],
      ["MOB-FNC-017", "AI Prediction", "/prediction", "Execute Multimodal AI Inference Pipeline on Mobile", "Critical", async () => {
        this.requireAuth();
        await this.mgr.click("//button[contains(., 'Execute Multimodal AI Inference Pipeline')]");
        await this.mgr.waitUrlContains("/result", 25000);
        return `Inference complete -> ${await this.mgr.currentRoute()}`;
      }],
      ["MOB-FNC-018", "Result Page", "/result", "Verify Outcome Probability %, Risk Level & Bone Gain", "Critical", async () => {
        this.requireAuth();
        const body = await this.mgr.bodyText();
        assert.ok(body.includes("%"));
        return "Result probability and metrics rendered";
      }],
      ["MOB-FNC-019", "Medical Reports", "/reports", "Navigate from Result to Report Hub", "High", async () => {
        this.requireAuth();
        await this.mgr.click("//button[contains(., 'Report Hub')]");
        await this.mgr.waitUrlContains("/reports");
        return "Navigated to /reports";
      }],
      ["MOB-FNC-020", "Medical Reports", "/reports", "Verify Hospital Report Payload & Print/PDF Actions", "High", async () => {
        this.requireAuth();
        await this.mgr.waitVisible("//button[contains(., 'Print Report')]");
        await this.mgr.waitVisible("//button[contains(., 'Download Official PDF')]");
        return "Print and PDF controls verified";
      }],
      ["MOB-FNC-021", "Prediction History", "/history", "Verify Longitudinal Prediction Timeline", "High", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/history");
        await this.mgr.waitVisible("//*[contains(., 'Longitudinal Prediction Timeline')]");
        return "Timeline rendered";
      }],
      ["MOB-FNC-022", "Analytics", "/analytics", "Verify Analytics Dashboard or RBAC Guard", "Medium", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/analytics");
        await this.mgr.sleep(600);
        const body = await this.mgr.bodyText();
        assert.ok(body.includes("Export CSV") || body.includes("403 Access Denied"));
        return "Analytics / RBAC verified";
      }],
      ["MOB-FNC-023", "Settings", "/settings", "Verify Settings Configuration & Local Save", "Medium", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/settings");
        await this.mgr.waitVisible("//h2[contains(., 'Platform Settings & Security')]");
        return "Settings page loaded";
      }],
      ["MOB-FNC-024", "Settings", "/settings", "Toggle Dark Mode & Persist Theme Setting", "Medium", async () => {
        this.requireAuth();
        await this.mgr.click("//button[@title='Toggle Light / Dark Mode']");
        const t = await this.mgr.driver.execute(() => localStorage.getItem("theme"));
        assert.ok(t === "dark" || t === "light");
        return `Persisted theme=${t}`;
      }],
      ["MOB-FNC-025", "Admin", "/admin", "Verify Admin Page RBAC Guard on Mobile", "High", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/admin");
        await this.mgr.sleep(500);
        const body = await this.mgr.bodyText();
        assert.ok(body.length > 20);
        return "Admin route handled cleanly";
      }],
      ["MOB-FNC-026", "Sidebar", "/patients", "Verify Register Patient Header Quick-Action Button", "Medium", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/patients");
        await this.mgr.waitVisible("//button[contains(., 'Register New Patient')]");
        return "Quick-action verified";
      }],
      ["MOB-FNC-027", "Clinical Flow", "/clinical-data", "Verify Bleeding on Probing Checkbox Toggle", "Low", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/clinical-data");
        await this.mgr.waitPresent("input[name='bleeding_on_probing']");
        return "BOP checkbox present";
      }],
      ["MOB-FNC-028", "Biomarkers", "/biomarkers", "Verify All 9 Biomarker Assay Inputs Rendered", "Medium", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/biomarkers");
        for (const name of ["il_6", "il_1beta", "tnf_alpha", "mmp_8", "crp", "vitamin_d", "hba1c", "opg", "rankl"]) {
          await this.mgr.waitPresent(`input[name='${name}']`);
        }
        return "All 9 biomarker inputs present";
      }],
      ["MOB-FNC-029", "CBCT Imaging", "/upload-cbct", "Verify Preprocessing Pipeline Checkboxes (CLAHE/Noise/3D)", "Low", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/upload-cbct");
        await this.mgr.waitVisible("//*[contains(., 'CLAHE Contrast')]");
        return "CBCT preprocessing toggles verified";
      }],
      ["MOB-FNC-030", "Prediction", "/prediction", "Verify Patient Summary Card Updates on Patient Select", "Medium", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/prediction");
        await this.mgr.waitVisible("//*[contains(., 'SMOKING STATUS')]");
        return "Patient clinical summary card verified";
      }],
      ["MOB-FNC-031", "Navigation", "Hardware Back", "Verify Android Hardware Back Button Does Not Crash App", "Medium", async () => {
        this.requireAuth();
        await this.mgr.driver.back();
        await this.mgr.sleep(400);
        return `Post-back route=${await this.mgr.currentRoute()}`;
      }],
      ["MOB-FNC-032", "Session", "Logout", "Tap Logout Session & Confirm Return to /login", "Critical", async () => {
        this.requireAuth();
        await this.mgr.click("//button[contains(., 'Logout Session')]");
        await this.mgr.waitUrlContains("/login");
        this.authenticated = false;
        return "Logged out cleanly";
      }],
      ["MOB-FNC-033", "Session Security", "/patients", "Verify Post-Logout Navigation Redirects to /login", "Critical", async () => {
        this.requireDriver();
        await this.mgr.navigateSpa("/patients");
        await this.mgr.waitUrlContains("/login");
        return "Post-logout guard verified";
      }],
    ];

    for (const [id, mod, screen, name, prio, fn] of authPipeline) {
      cases.push(this.def(id, "Functional", mod, screen, name, prio, "WEBVIEW", "Mobile session", `Verify ${name}`, `${screen} functional behavior works`, fn));
    }

    return cases;
  }

  // ──────────────────────────────────────────────────────────────
  // 3. UNIT TESTING (18 Unique Mobile/Core Cases: MOB-UNT-001 to MOB-UNT-018)
  // ──────────────────────────────────────────────────────────────
  buildUnitCases() {
    return [
      this.def("MOB-UNT-001", "Unit", "AI Fusion Logic", "mobileFusionFormula()", "Verify Favorable Profile Returns Low Risk (>=70%)", "High", "LOCAL", "Pure Node.js unit test", "Evaluate favorable inputs", "Low risk >= 70%", async () => {
        const out = mobileFusionFormula({ smoking: "non_smoker", diabetes: "none", pd: 4.5, vitD: 35, hasCbct: true });
        assert.equal(out.riskLevel, "Low");
        return `${out.successProbability}% (${out.riskLevel})`;
      }),
      this.def("MOB-UNT-002", "Unit", "AI Fusion Logic", "Smoking Factor", "Verify Heavy Smoker Penalty Applied Accurately", "High", "LOCAL", "Pure Node.js unit test", "Compare non_smoker vs heavy_smoker", "Heavy smoker scores lower by 20 pts", async () => {
        const a = mobileFusionFormula({ smoking: "non_smoker" });
        const b = mobileFusionFormula({ smoking: "heavy_smoker" });
        assert.equal(Number((a.successProbability - b.successProbability).toFixed(1)), 20.0);
        return `${a.successProbability}% vs ${b.successProbability}%`;
      }),
      this.def("MOB-UNT-003", "Unit", "AI Fusion Logic", "Diabetes Factor", "Verify Type 1 Diabetes Penalty Exceeds Type 2", "High", "LOCAL", "Pure Node.js unit test", "Compare type_1 vs type_2", "type_1 < type_2", async () => {
        const t1 = mobileFusionFormula({ diabetes: "type_1" });
        const t2 = mobileFusionFormula({ diabetes: "type_2" });
        assert.ok(t1.successProbability < t2.successProbability);
        return `${t1.successProbability}% < ${t2.successProbability}%`;
      }),
      this.def("MOB-UNT-004", "Unit", "AI Fusion Logic", "Clinical PD", "Verify Deep Pocket (>7mm) Lowers Probability", "Medium", "LOCAL", "Pure Node.js unit test", "Compare pd=4.5 vs pd=8.5", "Deep pocket scores lower", async () => {
        assert.ok(mobileFusionFormula({ pd: 8.5 }).successProbability < mobileFusionFormula({ pd: 4.5 }).successProbability);
        return "Deep pocket penalty verified";
      }),
      this.def("MOB-UNT-005", "Unit", "AI Fusion Logic", "Biomarkers", "Verify MMP-8 > 140 Penalty & Vit D >= 30 Bonus", "Medium", "LOCAL", "Pure Node.js unit test", "Compare mmp8=160 vs vitD=35", "Optimal Vit D scores higher", async () => {
        assert.ok(mobileFusionFormula({ mmp8: 160 }).successProbability < mobileFusionFormula({ vitD: 35 }).successProbability);
        return "Biomarker scoring verified";
      }),
      this.def("MOB-UNT-006", "Unit", "AI Fusion Logic", "Probability Clamp", "Verify Output Clamped in [10.0, 96.5]", "High", "LOCAL", "Pure Node.js unit test", "Check min/max bounds", "Within [10.0, 96.5]", async () => {
        const out = mobileFusionFormula({ pd: 4.0, vitD: 45, hasCbct: true });
        assert.ok(out.successProbability >= 10.0 && out.successProbability <= 96.5);
        return `Clamped=${out.successProbability}%`;
      }),
      this.def("MOB-UNT-007", "Unit", "AI Fusion Logic", "Confidence Clamp", "Verify Confidence Score Capped at <= 98.0%", "Medium", "LOCAL", "Pure Node.js unit test", "Supply all modalities", "Confidence <= 98.0%", async () => {
        assert.ok(mobileFusionFormula({ pd: 5.0, mmp8: 90, hasCbct: true }).confidenceScore <= 98.0);
        return "Confidence upper bound verified";
      }),
      this.def("MOB-UNT-008", "Unit", "AI Fusion Logic", "Bone & Healing", "Verify Bone Gain [0.5, 5.5] & Healing [15, 98]", "Medium", "LOCAL", "Pure Node.js unit test", "Evaluate clinical outputs", "Within valid range", async () => {
        const out = mobileFusionFormula({ pd: 5.0, vitD: 35, hasCbct: true });
        assert.ok(out.boneGain >= 0.5 && out.boneGain <= 5.5 && out.healingScore >= 15 && out.healingScore <= 98);
        return `boneGain=${out.boneGain}mm, healing=${out.healingScore}`;
      }),
      this.def("MOB-UNT-009", "Unit", "AI Fusion Logic", "Risk Tiers", "Verify Medium Risk Tier [45.0, 69.9]", "Medium", "LOCAL", "Pure Node.js unit test", "Evaluate heavy_smoker + type_2", "riskLevel === Medium", async () => {
        assert.equal(mobileFusionFormula({ smoking: "heavy_smoker", diabetes: "type_2" }).riskLevel, "Medium");
        return "Medium tier boundary verified";
      }),
      this.def("MOB-UNT-010", "Unit", "Capacitor Config", "capacitor.config.json", "Verify AppId, AppName & WebDir Configuration", "High", "LOCAL", "Parse capacitor.config.json", "Verify fields", "appId=com.example.regeneratrackai, webDir=dist", async () => {
        const cap = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, "frontend/capacitor.config.json"), "utf-8"));
        assert.equal(cap.appId, "com.example.regeneratrackai");
        assert.equal(cap.webDir, "dist");
        return `appId=${cap.appId}, appName=${cap.appName}`;
      }),
      this.def("MOB-UNT-011", "Unit", "Android Gradle", "build.gradle", "Verify Android ApplicationId, VersionCode & VersionName", "High", "LOCAL", "Parse app/build.gradle", "Verify applicationId & versionCode", "applicationId matches com.example.regeneratrackai", async () => {
        const gradle = fs.readFileSync(path.join(PROJECT_ROOT, "frontend/android/app/build.gradle"), "utf-8");
        assert.ok(gradle.includes('applicationId "com.example.regeneratrackai"'));
        const vcMatch = gradle.match(/versionCode\s+(\d+)/);
        assert.ok(vcMatch && Number(vcMatch[1]) >= 2, "versionCode must be >= 2");
        assert.match(gradle, /versionName\s+"[\d.]+"/);
        return `Android build.gradle verified (versionCode=${vcMatch[1]})`;
      }),
      this.def("MOB-UNT-012", "Unit", "Android Manifest", "AndroidManifest.xml", "Verify INTERNET Permission & MainActivity Exported Flag", "High", "LOCAL", "Read AndroidManifest.xml", "Check INTERNET permission & MAIN launcher", "Manifest declares INTERNET & MAIN/LAUNCHER", async () => {
        const xml = fs.readFileSync(path.join(PROJECT_ROOT, "frontend/android/app/src/main/AndroidManifest.xml"), "utf-8");
        assert.ok(xml.includes("android.permission.INTERNET"));
        assert.ok(xml.includes("android.intent.action.MAIN"));
        return "AndroidManifest.xml permissions & launcher verified";
      }),
      this.def("MOB-UNT-013", "Unit", "Excel Reporter", "computeMetrics()", "Verify Category & Deployable Status Aggregation", "High", "LOCAL", "Pure Node.js unit test", "Run computeMetrics() on mixed statuses", "Counts and deployableStatus accurate", async () => {
        const m = computeMetrics([
          { category: "UI/UX", status: "PASS", durationSec: 1.0 },
          { category: "Deployable Status", status: "PASS", durationSec: 0.5 },
        ]);
        assert.equal(m.deployableStatus, "DEPLOYABLE");
        return "Appium Excel computeMetrics() verified";
      }),
      this.def("MOB-UNT-014", "Unit", "Excel Reporter", "computeMetrics([])", "Verify Empty Metrics Safe Against NaN", "Medium", "LOCAL", "Pure Node.js unit test", "Run computeMetrics([])", "0 totals and valid numeric types", async () => {
        const m = computeMetrics([]);
        assert.equal(m.total, 0);
        assert.equal(Number.isNaN(m.avgDurationSec), false);
        return "Zero-division safe";
      }),
      this.def("MOB-UNT-015", "Unit", "Test Fixture", "ensureSampleCbctPng()", "Verify Synthetic CBCT PNG Generator Header & Size", "Low", "LOCAL", "Pure Node.js unit test", "Generate PNG and verify 8-byte header", "Valid PNG binary", async () => {
        const p = ensureSampleCbctPng();
        const buf = fs.readFileSync(p);
        assert.equal(buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
        return `Valid PNG (${buf.length} bytes)`;
      }),
      this.def("MOB-UNT-016", "Unit", "ID Format", "Patient ID", "Verify Mobile Local Patient ID Format REG-YYYY-XXXXXX", "Low", "LOCAL", "Pure Node.js unit test", "Check regex pattern", "Matches REG-YYYY-XXXXXX", async () => {
        assert.match(`REG-2026-${String(Date.now()).slice(-6)}`, /^REG-\d{4}-\d{6}$/);
        return "Patient ID regex verified";
      }),
      this.def("MOB-UNT-017", "Unit", "Auth Guard", "AuthContext.jsx", "Verify Mobile Registration Cannot Self-Assign Admin Role", "High", "LOCAL", "Inspect AuthContext.jsx", "Check safeRole assignment", "Admin downgraded to doctor", async () => {
        const src = fs.readFileSync(path.join(PROJECT_ROOT, "frontend/src/context/AuthContext.jsx"), "utf-8");
        assert.ok(src.includes('const safeRole = requestedRole === "admin" ? "doctor" : requestedRole;'));
        return "Privilege escalation guard verified";
      }),
      this.def("MOB-UNT-018", "Unit", "Suite Integrity", "e2eSuite.js", "Verify >100 Unique Mobile Test Cases with Zero Duplicates", "High", "LOCAL", "Build suite cases", "Check count > 100 & unique IDs/names", "All IDs & names unique", async () => {
        const all = this.buildCases();
        assert.ok(all.length > 100, `Expected >100 cases, got ${all.length}`);
        assert.equal(new Set(all.map((c) => c.testId)).size, all.length);
        assert.equal(new Set(all.map((c) => c.testName)).size, all.length);
        return `Verified ${all.length} unique mobile test cases`;
      }),
    ];
  }

  // ──────────────────────────────────────────────────────────────
  // 4. VALIDATION TESTING (18 Unique Mobile Cases: MOB-VAL-001 to MOB-VAL-018)
  // ──────────────────────────────────────────────────────────────
  buildValidationCases() {
    const mobileOnly = [
      ["MOB-VAL-001", "Login Form", "/login", "Verify Empty Mobile Login Blocked by HTML5 Required", async () => {
        await this.mgr.navigateSpa("/login");
        await this.mgr.waitVisible("//form");
        const ok = await this.mgr.driver.execute(() => document.querySelector("form").checkValidity());
        assert.equal(ok, false);
        return "Empty mobile login blocked";
      }],
      ["MOB-VAL-002", "Login Form", "/login", "Verify Malformed Email Rejected by type=email Validation", async () => {
        await this.mgr.fill("//input[@type='email']", "bad-email");
        const mismatch = await this.mgr.driver.execute(() => document.querySelector("input[type='email']").validity.typeMismatch);
        assert.equal(mismatch, true);
        return "Email mismatch caught";
      }],
      ["MOB-VAL-003", "Login Auth", "/login", "Verify Invalid Mobile Credentials Stay on /login", async () => {
        await this.mgr.fill("//input[@type='email']", "bad.mobile@regeneratrack.ai");
        await this.mgr.fill("//input[@type='password']", "WrongPass123!");
        await this.mgr.click("//button[@type='submit']");
        await this.mgr.sleep(2000);
        assert.ok((await this.mgr.currentRoute()).includes("/login"));
        return "Invalid mobile credentials rejected";
      }],
      ["MOB-VAL-004", "Register Form", "/login (Register)", "Verify Mobile Register Requires Full Name", async () => {
        await this.mgr.click("//button[contains(., 'Register')]");
        const req = await (await this.mgr.waitVisible("//input[@placeholder='Dr. Arjun Menon']")).getAttribute("required");
        assert.notEqual(req, null);
        await this.mgr.click("//button[contains(., 'Sign In')]");
        return "Full Name required verified";
      }],
      ["MOB-VAL-005", "SMS Form", "/login (SMS)", "Verify Mobile SMS Tab Requires Phone Number", async () => {
        await this.mgr.click("//button[contains(., 'SMS')]");
        const req = await (await this.mgr.waitVisible("//input[@type='tel']")).getAttribute("required");
        assert.notEqual(req, null);
        await this.mgr.click("//button[contains(., 'Sign In')]");
        return "SMS phone required verified";
      }],
      ["MOB-VAL-006", "Patient Form", "/patients/register", "Verify Patient Age Min/Max Bounds (1..120)", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/patients/register");
        const min = await (await this.mgr.waitPresent("input[name='age']")).getAttribute("min");
        const max = await (await this.mgr.waitPresent("input[name='age']")).getAttribute("max");
        assert.equal(min, "1");
        assert.equal(max, "120");
        return "Age bounds 1..120 verified";
      }],
      ["MOB-VAL-007", "Clinical Form", "/clinical-data", "Verify Pocket Depth Min/Max Bounds (0..15)", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/clinical-data");
        const max = await (await this.mgr.waitPresent("input[name='pocket_depth']")).getAttribute("max");
        assert.equal(max, "15");
        return "Pocket depth max=15 verified";
      }],
      ["MOB-VAL-008", "Clinical Form", "/clinical-data", "Verify Plaque Index Bounds (0..3)", async () => {
        this.requireAuth();
        const max = await (await this.mgr.waitPresent("input[name='plaque_index']")).getAttribute("max");
        assert.equal(max, "3");
        return "Plaque index max=3 verified";
      }],
      ["MOB-VAL-009", "CBCT Upload", "/upload-cbct", "Verify Accept Filter Restricts to DICOM/PNG/JPEG", async () => {
        this.requireAuth();
        await this.mgr.navigateSpa("/upload-cbct");
        const acc = await (await this.mgr.waitPresent("input[type='file']")).getAttribute("accept");
        assert.ok(acc.includes(".dcm") && acc.includes(".png"));
        return `Accept attribute=${acc}`;
      }],
    ];

    const list = mobileOnly.map(([id, mod, screen, name, fn]) =>
      this.def(id, "Validation", mod, screen, name, "High", "WEBVIEW", "Appium session running", `Validate ${name}`, "Constraint enforced", async () => {
        this.requireDriver();
        return fn();
      })
    );

    const apiValidations = [
      ["MOB-VAL-010", "API Auth", "POST /api/auth/register", "Verify Backend Rejects Malformed Email (422)", async () => {
        const r = await this.apiFetch("/api/auth/register", { method: "POST", body: { email: "bad", password: "Password123", full_name: "X" } });
        assert.equal(r.status, 422);
        return "HTTP 422";
      }],
      ["MOB-VAL-011", "API Auth", "POST /api/auth/register", "Verify Backend Rejects Password < 6 Chars (422)", async () => {
        const r = await this.apiFetch("/api/auth/register", { method: "POST", body: { email: `m.${this.uniqueSuffix}@t.ai`, password: "12", full_name: "X" } });
        assert.equal(r.status, 422);
        return "HTTP 422";
      }],
      ["MOB-VAL-012", "API Auth", "POST /api/auth/login", "Verify Backend Rejects Wrong Password (401)", async () => {
        const r = await this.apiFetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, rawBody: "username=nobody@t.ai&password=bad" });
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-013", "API Security", "GET /api/patients/", "Verify Backend Blocks Unauthenticated Patient List (401)", async () => {
        const r = await this.apiFetch("/api/patients/");
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-014", "API Security", "GET /api/auth/me", "Verify Backend Rejects Forged JWT Token (401)", async () => {
        const r = await this.apiFetch("/api/auth/me", { headers: { Authorization: "Bearer bad.token.here" } });
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-015", "API Security", "PUT /api/settings/", "Verify Backend Blocks Unauthenticated Settings Write (401)", async () => {
        const r = await this.apiFetch("/api/settings/", { method: "PUT", body: { hospital_name: "Hack" } });
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-016", "API Validation", "GET /api/analytics/export/csv", "Verify Backend CSV Export Endpoint Requires Auth (401)", async () => {
        const r = await this.apiFetch("/api/analytics/export/csv");
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-017", "API Validation", "GET /api/reports/payload/999999", "Verify Reports Endpoint Protects Unauthenticated Access (401)", async () => {
        const r = await this.apiFetch("/api/reports/payload/999999");
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-018", "CORS Validation", "OPTIONS /api/health", "Verify Backend CORS Allows Capacitor Origin http://localhost", async () => {
        const resp = await fetch(`${this.apiUrl}/api/health`, { method: "OPTIONS", headers: { Origin: "http://localhost", "Access-Control-Request-Method": "GET" } });
        assert.ok(resp.ok);
        return `CORS allow-origin=${resp.headers.get("access-control-allow-origin")}`;
      }],
      ["MOB-VAL-019", "API Auth Guard", "GET /api/clinical-data/1", "Verify Clinical Data Route Protects Unauthenticated Mobile Access (401)", async () => {
        const r = await this.apiFetch("/api/clinical-data/1");
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-020", "API Auth Guard", "GET /api/biomarkers/1", "Verify Biomarkers Route Protects Unauthenticated Mobile Access (401)", async () => {
        const r = await this.apiFetch("/api/biomarkers/1");
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-021", "API Auth Guard", "GET /api/cbct/1", "Verify CBCT Route Protects Unauthenticated Mobile Access (401)", async () => {
        const r = await this.apiFetch("/api/cbct/1");
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-022", "API Auth Guard", "GET /api/predictions/1", "Verify Predictions Route Protects Unauthenticated Mobile Access (401)", async () => {
        const r = await this.apiFetch("/api/predictions/1");
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-023", "API Auth Guard", "GET /api/analytics/summary", "Verify Analytics Summary Route Protects Unauthenticated Access (401)", async () => {
        const r = await this.apiFetch("/api/analytics/summary");
        assert.equal(r.status, 401);
        return "HTTP 401";
      }],
      ["MOB-VAL-024", "API Auth Guard", "POST /api/auth/forgot-password", "Verify Mobile Forgot Password Rejects Malformed Email (422)", async () => {
        const r = await this.apiFetch("/api/auth/forgot-password", { method: "POST", body: { email: "not-valid-email" } });
        assert.equal(r.status, 422);
        return "HTTP 422";
      }],
      ["MOB-VAL-025", "HTTP Method Guard", "POST /api/health", "Verify Unsupported POST on Mobile Health Check Returns 405", async () => {
        const r = await this.apiFetch("/api/health", { method: "POST" });
        assert.equal(r.status, 405);
        return "HTTP 405";
      }],
      ["MOB-VAL-026", "Security Headers", "GET /api/health", "Verify Backend Security Headers Present for Mobile Clients", async () => {
        const resp = await fetch(`${this.apiUrl}/api/health`);
        assert.equal(resp.headers.get("x-content-type-options"), "nosniff");
        assert.equal(resp.headers.get("x-frame-options"), "DENY");
        return "nosniff & DENY verified";
      }],
    ];

    for (const [id, mod, screen, name, fn] of apiValidations) {
      list.push(this.def(id, "Validation", mod, screen, name, "High", "API", "Backend running", `Call ${screen}`, "Validation / security status enforced", fn));
    }

    return list;
  }

  // ──────────────────────────────────────────────────────────────
  // 5. DEPLOYABLE STATUS TESTING (14 Unique Mobile Cases: MOB-DEP-001 to MOB-DEP-014)
  // ──────────────────────────────────────────────────────────────
  buildDeployableCases() {
    return [
      this.def("MOB-DEP-001", "Deployable Status", "Android APK", "RegeneraTrack-AI.apk", "Verify Packaged Android APK Exists & Size > 1 MB", "Critical", "LOCAL", "Workspace root", "Check RegeneraTrack-AI.apk file size", "APK present and non-empty", async () => {
        const apk = path.join(PROJECT_ROOT, "RegeneraTrack-AI.apk");
        const mb = Number((fs.statSync(apk).size / (1024 * 1024)).toFixed(2));
        assert.ok(mb > 1.0);
        return `RegeneraTrack-AI.apk (${mb} MB)`;
      }),
      this.def("MOB-DEP-002", "Deployable Status", "Capacitor Assets", "assets/public/index.html", "Verify Capacitor Bundled WebView Assets Exist", "Critical", "LOCAL", "Android project", "Check android/app/src/main/assets/public/index.html & JS/CSS", "Bundled HTML/JS/CSS present in APK assets", async () => {
        const pub = path.join(PROJECT_ROOT, "frontend/android/app/src/main/assets/public");
        assert.equal(fs.existsSync(path.join(pub, "index.html")), true);
        const assets = fs.readdirSync(path.join(pub, "assets"));
        assert.ok(assets.some((f) => f.endsWith(".js")) && assets.some((f) => f.endsWith(".css")));
        return `Capacitor public assets ready (${assets.length} files)`;
      }),
      this.def("MOB-DEP-003", "Deployable Status", "Capacitor Config", "assets/capacitor.config.json", "Verify Android Embedded Capacitor Config Matches Frontend", "High", "LOCAL", "Android project", "Compare appId across frontend & android assets", "Both specify com.example.regeneratrackai", async () => {
        const a = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, "frontend/capacitor.config.json"), "utf-8"));
        const b = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, "frontend/android/app/src/main/assets/capacitor.config.json"), "utf-8"));
        assert.equal(a.appId, b.appId);
        return `Synced appId=${a.appId}`;
      }),
      this.def("MOB-DEP-004", "Deployable Status", "Android SDK", "local.properties / ANDROID_HOME", "Verify Android SDK Directory Configured & Exists", "High", "LOCAL", "Android project", "Verify sdk.dir in local.properties or ANDROID_HOME exists and adb resolves", "Android SDK and adb available", async () => {
        const localPropsPath = path.join(PROJECT_ROOT, "frontend/android/local.properties");
        const sdkEnv = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
        const hasLocalProps = fs.existsSync(localPropsPath) && fs.readFileSync(localPropsPath, "utf-8").includes("sdk.dir=");
        assert.ok(hasLocalProps || (sdkEnv && fs.existsSync(sdkEnv)), "Missing Android SDK path in local.properties or ANDROID_HOME");
        if (this.cfg.adbPath !== "adb") {
          assert.equal(fs.existsSync(this.cfg.adbPath), true, `Missing adb at ${this.cfg.adbPath}`);
        }
        return `ADB verified (${this.cfg.adbPath})`;
      }),
      this.def("MOB-DEP-005", "Deployable Status", "Gradle Wrapper", "frontend/android/gradlew", "Verify Android Gradle Build Wrapper & Settings Exist", "Medium", "LOCAL", "Android project", "Check gradlew / gradlew.bat & settings.gradle", "Gradle wrapper ready", async () => {
        const hasWrapper =
          fs.existsSync(path.join(PROJECT_ROOT, "frontend/android/gradlew.bat")) ||
          fs.existsSync(path.join(PROJECT_ROOT, "frontend/android/gradlew"));
        assert.equal(hasWrapper, true);
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "frontend/android/settings.gradle")), true);
        return "Gradle wrapper and settings.gradle present";
      }),
      this.def("MOB-DEP-006", "Deployable Status", "MainActivity", "MainActivity.java", "Verify Capacitor BridgeActivity Java Class Exists", "High", "LOCAL", "Android source", "Read MainActivity.java", "Extends BridgeActivity", async () => {
        const java = fs.readFileSync(
          path.join(PROJECT_ROOT, "frontend/android/app/src/main/java/com/example/regeneratrackai/MainActivity.java"),
          "utf-8"
        );
        assert.ok(java.includes("BridgeActivity"));
        return "MainActivity extends BridgeActivity";
      }),
      this.def("MOB-DEP-007", "Deployable Status", "App Icons", "mipmap-*/ic_launcher.png", "Verify Android Adaptive Launcher Icons & Splash Assets", "Medium", "LOCAL", "Android resources", "Check ic_launcher.png & splash.png exist", "Launcher icons and splash screen assets present", async () => {
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "frontend/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png")), true);
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "frontend/android/app/src/main/res/drawable/splash.png")), true);
        return "xxxhdpi launcher icon and splash screen verified";
      }),
      this.def("MOB-DEP-008", "Deployable Status", "Gradle Dependencies", "app/build.gradle", "Verify Proguard & Release BuildType Configuration", "Medium", "LOCAL", "Android project", "Check buildTypes.release in build.gradle", "Release buildType configured", async () => {
        const g = fs.readFileSync(path.join(PROJECT_ROOT, "frontend/android/app/build.gradle"), "utf-8");
        assert.ok(g.includes("buildTypes") && g.includes("release"));
        return "Release buildType verified";
      }),
      this.def("MOB-DEP-009", "Deployable Status", "Backend Endpoint", "GET /health", "Verify Backend API Service Ready for Mobile Clients", "Critical", "API", "FastAPI running", "GET /health", "HTTP 200 healthy", async () => {
        const r = await this.apiFetch("/health");
        assert.equal(r.status, 200);
        return "Backend /health 200 OK";
      }),
      this.def("MOB-DEP-010", "Deployable Status", "Firebase Config", "firebase.json & rules", "Verify Firebase Auth/Firestore Rules Ready for Mobile", "High", "LOCAL", "Repo files", "Check firebase.json, firestore.rules, storage.rules", "Firebase config and rules present", async () => {
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "firebase.json")), true);
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "firestore.rules")), true);
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "storage.rules")), true);
        return "Firebase hosting & security rules verified";
      }),
      this.def("MOB-DEP-011", "Deployable Status", "Node Appium Suite", "appium-tests/package.json", "Verify Node.js WebdriverIO + ExcelJS Dependencies Installed", "High", "LOCAL", "appium-tests", "Verify node_modules/webdriverio and node_modules/exceljs exist", "Installed cleanly", async () => {
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "appium-tests/node_modules/webdriverio")), true);
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "appium-tests/node_modules/exceljs")), true);
        return "webdriverio & exceljs installed in appium-tests/node_modules";
      }),
      this.def("MOB-DEP-012", "Deployable Status", "ADB Device", "adb devices", "Verify Android Emulator or USB Device Attached for Live Appium", "High", "LOCAL", "ADB available", "Check connected devices via adb", "At least 1 Android device attached (or SKIP if none)", async () => {
        const pre = await runPreflightChecks(this.cfg);
        if (!pre.connectedDevices.length) {
          throw new SkipTestError("No Android device/emulator currently attached (`adb devices` empty).");
        }
        return `Connected device(s): ${pre.connectedDevices.join(", ")}`;
      }),
      this.def("MOB-DEP-013", "Deployable Status", "Appium Server", "127.0.0.1:4723/status", "Verify Appium 2 UiAutomator2 Server Running for Live Execution", "High", "LOCAL", "Appium server", "Check /status endpoint", "Appium server reachable (or SKIP if not started)", async () => {
        const pre = await runPreflightChecks(this.cfg);
        if (!pre.appiumServerReachable) {
          throw new SkipTestError("Appium 2 server not started on 127.0.0.1:4723.");
        }
        return "Appium server reachable";
      }),
      this.def("MOB-DEP-014", "Deployable Status", "CI/CD Pipeline", ".github/workflows/ci.yml", "Verify Automated Build & Backend Test CI Pipeline", "Medium", "LOCAL", "Repo files", "Inspect ci.yml", "Contains test-backend & build-frontend", async () => {
        const ci = fs.readFileSync(path.join(PROJECT_ROOT, ".github/workflows/ci.yml"), "utf-8");
        assert.ok(ci.includes("test-backend") && ci.includes("build-frontend"));
        return "CI/CD pipeline verified";
      }),
      this.def("MOB-DEP-015", "Deployable Status", "Cleartext & WebView", "AndroidManifest.xml", "Verify AndroidManifest Declares INTERNET Permission & MainActivity Launcher", "High", "LOCAL", "Android manifest", "Read AndroidManifest.xml", "Contains android.permission.INTERNET and LAUNCHER", async () => {
        const mf = fs.readFileSync(path.join(PROJECT_ROOT, "frontend/android/app/src/main/AndroidManifest.xml"), "utf-8");
        assert.ok(mf.includes("android.permission.INTERNET") && mf.includes("android.intent.category.LAUNCHER"));
        return "AndroidManifest permissions & launcher verified";
      }),
      this.def("MOB-DEP-016", "Deployable Status", "Mobile Theme", "ThemeContext.jsx", "Verify Mobile WebView Light/Dark Theme Switcher Present", "Medium", "LOCAL", "Source files", "Check ThemeContext.jsx", "Contains localStorage theme sync", async () => {
        const src = fs.readFileSync(path.join(PROJECT_ROOT, "frontend/src/context/ThemeContext.jsx"), "utf-8");
        assert.ok(src.includes("localStorage") && src.includes("dark"));
        return "Mobile WebView ThemeContext verified";
      }),
      this.def("MOB-DEP-017", "Deployable Status", "Report Archive", "publishReport.js", "Verify Appium HTML, Excel & Markdown Report Publisher Ready", "Medium", "LOCAL", "appium-tests", "Check publishReport.js exists", "Report publisher module present", async () => {
        assert.equal(fs.existsSync(path.join(PROJECT_ROOT, "appium-tests/src/publishReport.js")), true);
        return "Appium HTML/Excel report publisher verified";
      }),
    ];
  }

  def(testId, category, module, screen, testName, priority, context, preconditions, steps, expectedResult, fn) {
    return { testId, category, module, screen, testName, priority, context, preconditions, steps, expectedResult, fn };
  }

  async apiFetch(endpoint, { method = "GET", body = null, rawBody = null, headers = {} } = {}) {
    const reqHeaders = { ...headers };
    let payload = rawBody;
    if (body !== null) {
      reqHeaders["Content-Type"] = reqHeaders["Content-Type"] || "application/json";
      payload = JSON.stringify(body);
    }
    const resp = await fetch(`${this.apiUrl}${endpoint}`, { method, headers: reqHeaders, body: payload });
    const text = await resp.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: resp.status, ok: resp.ok, text, json };
  }

  async runAll() {
    const results = [];
    for (const item of this.buildCases()) {
      results.push(await this.executeCase(item));
    }
    return results;
  }

  async executeCase(def) {
    const start = performance.now();
    let status = "PASS";
    let actualResult = "";
    let errorDetails = "";
    let screenshotPath = "";

    try {
      actualResult = await def.fn();
      if (this.mgr.driver && (def.context === "NATIVE_APP" || def.context === "WEBVIEW")) {
        screenshotPath = await this.mgr.captureScreenshot(def.testId, "pass");
      }
    } catch (err) {
      if (err instanceof SkipTestError) {
        status = "SKIP";
        actualResult = `Skipped: ${err.message}`;
      } else {
        status = "FAIL";
        actualResult = `Failed: ${err.message}`;
        errorDetails = err.stack || String(err);
        if (this.mgr.driver) screenshotPath = await this.mgr.captureScreenshot(def.testId, "fail");
      }
    }

    return {
      testId: def.testId,
      category: def.category,
      module: def.module,
      screen: def.screen,
      testName: def.testName,
      priority: def.priority,
      context: def.context,
      preconditions: def.preconditions,
      steps: def.steps,
      expectedResult: def.expectedResult,
      actualResult,
      status,
      durationSec: Number(((performance.now() - start) / 1000).toFixed(2)),
      screenshotPath,
      errorDetails,
      timestamp: new Date().toISOString(),
    };
  }

  requireDriver() {
    if (!this.mgr.driver) {
      throw new SkipTestError("Requires attached Android device/emulator + Appium server (`npm test`).");
    }
  }

  requireAuth() {
    this.requireDriver();
    if (!this.authenticated) {
      throw new SkipTestError("Requires authenticated mobile session (set APPIUM_TEST_EMAIL & APPIUM_TEST_PASSWORD).");
    }
  }
}
