import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { 
  Stethoscope, Lock, Mail, User, Phone, Smartphone, 
  ShieldCheck, ArrowRight, Activity 
} from "lucide-react";

export default function LoginPage() {
  const { 
    login, loginWithGoogle, register, resetPassword, 
    setupRecaptcha, sendPhoneOtp, verifyPhoneOtp 
  } = useAuth();
  
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("email"); // email, register, phone
  
  // Email/Password State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("doctor");
  const [showPassword, setShowPassword] = useState(false);
  
  // Phone Auth State
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState(null);
  
  // Modals & UI States
  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [verificationMessage, setVerificationMessage] = useState("");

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
        addToast("Registration successful! Please check your email to verify your account.", "success");
        setVerificationMessage(`A verification link has been sent to ${email}. Please verify your email before logging in.`);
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

  const handleGoogleAuth = async () => {
    setLoading(true);
    const res = await loginWithGoogle();
    if (res.success) {
      addToast("Signed in with Google successfully!", "success");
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
    const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+${phoneNumber}`;
    
    const res = await sendPhoneOtp(formattedPhone, appVerifier);
    if (res.success) {
      setConfirmationResult(res.confirmationResult);
      setOtpSent(true);
      addToast(`SMS sent to ${formattedPhone}`, "success");
    } else {
      addToast(res.error, "error");
    }
    setLoading(false);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpCode) return addToast("Please enter the 6-digit code", "error");
    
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

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    const res = await resetPassword(resetEmail || email);
    if (res.success) {
      addToast(`Password reset link sent to ${resetEmail || email}`, "success");
      setShowForgotModal(false);
    } else {
      addToast(res.error, "error");
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6 relative overflow-hidden">
      {/* Background Ambient Glows */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-teal-500/15 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 shadow-xl shadow-blue-500/30 text-white mb-3">
            <Activity className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            RegeneraTrack <span className="text-blue-400">AI</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-medium">Enterprise Periodontal Platform</p>
        </div>

        {/* Verification Message Banner */}
        {verificationMessage && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-start gap-3 shadow-lg">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <p>{verificationMessage}</p>
          </div>
        )}

        {/* Card Form */}
        <div className="bg-slate-800/80 backdrop-blur-xl border border-slate-700/80 rounded-3xl p-8 shadow-2xl">
          <div className="flex border-b border-slate-700 mb-6">
            <button
              onClick={() => setActiveTab("email")}
              className={`flex-1 pb-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                activeTab === "email" ? "text-blue-400 border-b-2 border-blue-500" : "text-slate-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => setActiveTab("register")}
              className={`flex-1 pb-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                activeTab === "register" ? "text-blue-400 border-b-2 border-blue-500" : "text-slate-400 hover:text-white"
              }`}
            >
              Register
            </button>
            <button
              onClick={() => setActiveTab("phone")}
              className={`flex-1 pb-3 text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1 ${
                activeTab === "phone" ? "text-blue-400 border-b-2 border-blue-500" : "text-slate-400 hover:text-white"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> SMS
            </button>
          </div>

          {/* EMAIL & REGISTER FORM */}
          {(activeTab === "email" || activeTab === "register") && (
            <form onSubmit={handleEmailAuth} className="space-y-4">
              {activeTab === "register" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name & Credentials</label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Dr. Jane Smith"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="doctor@hospital.org"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-12 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-blue-400 hover:text-blue-300"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {activeTab === "register" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Role Designation</label>
                  <div className="grid grid-cols-2 gap-2">
                    {["doctor", "researcher"].map((r) => (
                      <button
                        type="button"
                        key={r}
                        onClick={() => setRole(r)}
                        className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-all ${
                          role === r
                            ? "bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-500/30"
                            : "bg-slate-900/60 border-slate-700 text-slate-400 hover:text-white"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-2 text-center">
                    Note: Admin privileges must be securely assigned by system administrators.
                  </p>
                </div>
              )}

              {activeTab === "email" && (
                <div className="flex items-center justify-end text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="text-blue-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition-all mt-4"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <span>{activeTab === "register" ? "Complete Registration" : "Authenticate Session"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* PHONE AUTH FORM */}
          {activeTab === "phone" && (
            <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
              {!otpSent ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Mobile Number</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+1 (555) 000-0000"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  </div>
                  <div id="recaptcha-container" className="mt-2 flex justify-center"></div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Enter SMS Code</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full px-4 py-3 bg-slate-900/90 border border-slate-700 rounded-xl text-center text-xl tracking-[0.5em] text-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                  <div className="flex justify-end mt-2">
                    <button
                      type="button"
                      onClick={() => setOtpSent(false)}
                      className="text-[10px] text-slate-400 hover:text-white"
                    >
                      Change phone number
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all mt-4"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <span>{!otpSent ? "Send SMS Code" : "Verify & Login"}</span>
                )}
              </button>
            </form>
          )}

          <div className="relative my-6 flex items-center justify-center">
            <div className="border-t border-slate-700/80 w-full"></div>
            <span className="bg-slate-800/90 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest absolute">
              Or Provider
            </span>
          </div>

          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={loading}
            className="w-full py-2.5 px-4 bg-slate-900/90 hover:bg-slate-950 border border-slate-700 hover:border-slate-600 text-white font-medium rounded-xl shadow-md flex items-center justify-center gap-2.5 transition-all text-xs"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Reset Password</h3>
            <p className="text-xs text-slate-400">
              Enter your registered hospital email address to receive password reset instructions.
            </p>
            <form onSubmit={handleForgotSubmit} className="space-y-3">
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="doctor@hospital.org"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500"
                >
                  Send Reset Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
