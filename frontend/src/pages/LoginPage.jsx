import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTheme } from "../context/ThemeContext";
import { BrandMark } from "../components/Sidebar";
import { Lock, SlidersHorizontal, BarChart2, Crosshair, Sun, Moon } from "lucide-react";

export default function LoginPage() {
  const { darkMode, toggleTheme } = useTheme();
  const {
    login,
    loginWithGoogle,
    register,
    resetPassword,
    resendEmailVerification,
    setupRecaptcha,
    sendPhoneOtp,
    verifyPhoneOtp,
  } = useAuth();

  const { addToast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("email"); // email | register | phone
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("doctor");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetFeedback, setResetFeedback] = useState(null);
  const [verificationMessage, setVerificationMessage] = useState("");
  const [pendingCreds, setPendingCreds] = useState(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (activeTab === "phone") {
      setupRecaptcha("recaptcha-container");
    }
  }, [activeTab, setupRecaptcha]);

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    if (activeTab === "register") {
      const res = await register(email, password, fullName, role);
      if (res.success) {
        addToast(res.message || "Verification email sent. Check Inbox and Spam.", "success");
        setVerificationMessage(
          res.message || `A verification link has been sent to ${email}. Check Inbox and Spam/Junk folders.`
        );
        setPendingCreds({ email: email.trim(), password });
        setActiveTab("email");
        setPassword("");
      } else {
        addToast(res.error, "error");
      }
    } else {
      const res = await login(email, password);
      if (res.success) {
        addToast("Signed in successfully.", "success");
        navigate("/");
      } else {
        addToast(res.error, "error");
      }
    }
    setLoading(false);
  };

  const handleSsoAuth = async () => {
    setLoading(true);
    const res = await loginWithGoogle();
    if (res.success) {
      addToast("Signed in with institutional SSO!", "success");
      navigate("/");
    } else {
      addToast(res.error, "error");
    }
    setLoading(false);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!phoneNumber) return addToast("Please enter a phone number", "error");
    setLoading(true);
    const appVerifier = window.recaptchaVerifier;
    const formattedPhone = phoneNumber.startsWith("+") ? phoneNumber : `+${phoneNumber}`;
    const res = await sendPhoneOtp(formattedPhone, appVerifier);
    if (res.success) {
      setConfirmationResult(res.confirmationResult);
      setOtpSent(true);
      addToast(`SMS verification sent to ${formattedPhone}`, "success");
    } else {
      addToast(res.error, "error");
    }
    setLoading(false);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpCode) return addToast("Enter the 6-digit verification code", "error");
    setLoading(true);
    const res = await verifyPhoneOtp(confirmationResult, otpCode);
    if (res.success) {
      addToast("Phone verified successfully!", "success");
      navigate("/");
    } else {
      addToast(res.error, "error");
    }
    setLoading(false);
  };

  const handleResendVerification = async () => {
    setResending(true);
    const targetEmail = pendingCreds?.email || email;
    const targetPwd = pendingCreds?.password || password;
    const res = await resendEmailVerification(targetEmail, targetPwd);
    if (res.success) {
      addToast(res.message, "success");
      setVerificationMessage(res.message);
    } else {
      addToast(res.error, "error");
    }
    setResending(false);
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setResetLoading(true);
    setResetFeedback(null);
    const res = await resetPassword(resetEmail);
    if (res.success) {
      addToast(res.message, "success");
      setResetFeedback({ type: "success", text: res.message });
    } else {
      addToast(res.error, "error");
      setResetFeedback({ type: "error", text: res.error });
    }
    setResetLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      {/* Left Institutional Dark Navy Hero Panel (PDF Page 1) */}
      <div className="lg:w-[54%] bg-[#0B1F33] text-white px-8 py-10 lg:px-14 lg:py-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-14">
            <BrandMark size="lg" />
            <h1 className="text-lg font-bold tracking-tight text-white">
              RegeneraTrack AI<sup className="text-[10px] ml-0.5 font-semibold opacity-80">TM</sup>
            </h1>
          </div>

          <div className="max-w-xl">
            <h2 className="text-3xl sm:text-[42px] font-bold leading-[1.12] tracking-tight text-white">
              Know whether the defect will regenerate before you operate.
            </h2>
            <p className="mt-5 text-[15.5px] leading-relaxed text-slate-300/90 max-w-lg">
              A multimodal prediction workspace that reads baseline CBCT, clinical parameters and GCF biomarker profiles to estimate site-specific regeneration success, with the reasoning behind every number.
            </p>
          </div>

          {/* Preview Metric Card + 3 Feature Points */}
          <div className="mt-10 flex flex-col xl:flex-row xl:items-center gap-7">
            <div className="bg-[#122942] border border-white/10 rounded-2xl p-5 flex items-center gap-4 max-w-md shadow-xl">
              <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r="26" stroke="#1E3A5F" strokeWidth="5.5" fill="none" />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    stroke="#1DB584"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${0.78 * 2 * Math.PI * 26} ${2 * Math.PI * 26}`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xs font-extrabold text-white leading-none tabular-nums">78%</span>
                  <span className="text-[7px] font-bold tracking-wider text-emerald-300 mt-0.5">SUCCESS</span>
                </div>
              </div>
              <div className="text-xs leading-relaxed">
                <p className="text-slate-400">Sample site: tooth 36, distal</p>
                <p className="text-[14.5px] font-bold text-white mt-0.5">3-wall intrabony defect</p>
                <p className="text-slate-300/90 mt-1">
                  Interval 70 to 85%. Driven by defect angle, wall count and MMP-8 level.
                </p>
              </div>
            </div>

            <ul className="space-y-3 text-[13.5px] text-slate-200">
              <li className="flex items-center gap-2.5">
                <Crosshair className="w-4 h-4 text-teal-400 shrink-0" />
                <span>Automated CBCT defect segmentation</span>
              </li>
              <li className="flex items-center gap-2.5">
                <BarChart2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span>Explainable, calibrated probabilities</span>
              </li>
              <li className="flex items-center gap-2.5">
                <SlidersHorizontal className="w-4 h-4 text-teal-400 shrink-0" />
                <span>What-if treatment simulation</span>
              </li>
            </ul>
          </div>
        </div>

        <p className="mt-12 text-xs text-slate-400">
          Clinical decision support. Predictions inform, and never replace, clinical judgement.
        </p>
      </div>

      {/* Right Institutional Sign-In Panel (PDF Page 1) */}
      <div className="lg:w-[46%] relative flex items-center justify-center px-6 py-12 sm:px-12 bg-white dark:bg-[#0F1C2B] text-slate-900 dark:text-slate-100 transition-colors">
        <button
          type="button"
          onClick={toggleTheme}
          title="Toggle Light / Dark Mode"
          className="absolute top-5 right-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
          <span>{darkMode ? "Light" : "Dark"}</span>
        </button>

        <div className="w-full max-w-[400px]">
          <h3 className="text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
            {activeTab === "register" ? "Create account" : activeTab === "phone" ? "SMS Verification" : "Sign in"}
          </h3>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400 mt-1.5">
            Use your institutional account to open your case workspace.
          </p>

          {/* Compact Subtle Mode Switcher */}
          <div className="flex border-b border-slate-200 dark:border-slate-700 mt-6 mb-5 gap-6 text-[13px] font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("email")}
              className={`pb-2.5 border-b-2 transition-colors ${
                activeTab === "email"
                  ? "border-[#0D7A83] text-[#0D7A83] dark:text-teal-400"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("register")}
              className={`pb-2.5 border-b-2 transition-colors ${
                activeTab === "register"
                  ? "border-[#0D7A83] text-[#0D7A83] dark:text-teal-400"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("phone")}
              className={`pb-2.5 border-b-2 transition-colors ${
                activeTab === "phone"
                  ? "border-[#0D7A83] text-[#0D7A83] dark:text-teal-400"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              SMS
            </button>
          </div>

          {verificationMessage && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs space-y-2">
              <p>{verificationMessage}</p>
              <button
                type="button"
                disabled={resending}
                onClick={handleResendVerification}
                className="font-semibold text-[#0D7A83] dark:text-teal-300 hover:underline disabled:opacity-60"
              >
                {resending ? "Sending..." : "Resend verification email"}
              </button>
            </div>
          )}

          {activeTab === "phone" ? (
            <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
              {!otpSent ? (
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Phone number (with country code)
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] focus:border-[#0D7A83] outline-none"
                  />
                  <div id="recaptcha-container" className="mt-2" />
                </div>
              ) : (
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    6-Digit OTP Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm tracking-widest text-center font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0D7A83] hover:bg-[#0A636B] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {loading ? "Processing..." : otpSent ? "Verify & Sign in" : "Send Verification Code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleEmailAuth} className="space-y-4">
              {activeTab === "register" && (
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Dr. Arjun Menon"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] focus:border-[#0D7A83] outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[13px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Work email
                </label>
                <input
                  type="email"
                  required
                  placeholder="arjun.menon@demo-dental.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] focus:border-[#0D7A83] outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[13px] font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] focus:border-[#0D7A83] outline-none"
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white bg-white dark:bg-slate-900 focus:ring-2 focus:ring-[#0D7A83] focus:border-[#0D7A83] outline-none"
                >
                  <option value="doctor">Periodontist</option>
                  <option value="researcher">Researcher</option>
                </select>
              </div>

              {activeTab === "email" && (
                <div className="flex items-center justify-between pt-0.5 text-[13px]">
                  <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={keepSignedIn}
                      onChange={(e) => setKeepSignedIn(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 accent-[#0D7A83]"
                    />
                    <span>Keep me signed in on this device</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setResetFeedback(null);
                      setShowForgotModal(true);
                    }}
                    className="text-[#0D7A83] dark:text-teal-400 font-semibold hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0D7A83] hover:bg-[#0A636B] text-white text-sm font-semibold transition-colors shadow-sm disabled:opacity-60"
              >
                {loading
                  ? "Signing in..."
                  : activeTab === "register"
                  ? "Create account"
                  : "Sign in"}
              </button>
            </form>
          )}

          {/* Institutional SSO Divider */}
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-700" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white dark:bg-[#0F1C2B] px-3 text-slate-400">or</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSsoAuth}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            <span>Continue with institutional SSO</span>
          </button>

          <p className="mt-5 flex items-start gap-2 text-xs text-slate-400 leading-relaxed">
            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>Two-factor verification, role-based access and a full audit trail protect patient data.</span>
          </p>
        </div>
      </div>

      {/* Password Reset Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#132234] rounded-2xl border border-slate-200 dark:border-slate-700 max-w-sm w-full p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Reset Password</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Enter your registered work email to receive a password reset link (check Inbox &amp; Spam/Junk folders).
            </p>
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <input
                type="email"
                required
                placeholder="arjun.menon@demo-dental.edu"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
              {resetFeedback && (
                <div
                  className={`p-2.5 rounded-lg text-xs border ${
                    resetFeedback.type === "success"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                      : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                  }`}
                >
                  {resetFeedback.text}
                </div>
              )}
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="px-4 py-2 text-xs font-semibold bg-[#0D7A83] text-white rounded-lg hover:bg-[#0A636B] disabled:opacity-60"
                >
                  {resetLoading ? "Sending..." : "Send Reset Link"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
