import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

import { Stethoscope, Lock, Mail, User, ShieldCheck, ArrowRight, Activity, Server, Globe } from "lucide-react";
import { getBaseUrl } from "../services/api";

export default function LoginPage() {
  const { login, loginWithGoogle, register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("dr.smith@regeneratrack.ai");
  const [password, setPassword] = useState("SecurePassword123!");
  const [fullName, setFullName] = useState("Dr. Jane Smith");
  const [role, setRole] = useState("doctor");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [showServerModal, setShowServerModal] = useState(false);
  const [serverUrl, setServerUrl] = useState(() => localStorage.getItem("regenera_custom_api_url") || getBaseUrl());

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (isRegister) {
      const res = await register(email, password, fullName, role);
      if (res.success) {
        addToast(
          res.isFallback
            ? "Account created in Demo Mode (Backend offline)"
            : "Account registered and signed in successfully!",
          res.isFallback ? "info" : "success"
        );
        navigate("/");
      } else {
        addToast(res.error || "Registration failed", "error");
      }
    } else {
      const res = await login(email, password, rememberMe);
      if (res.success) {
        addToast(
          res.isFallback
            ? "Signed in with Demo Session (Backend offline)"
            : "Signed in successfully. Welcome back!",
          res.isFallback ? "info" : "success"
        );
        navigate("/");
      } else {
        addToast(res.error || "Login failed", "error");
      }
    }
    setLoading(false);
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    const res = await loginWithGoogle();
    if (res.success) {
      addToast(
        res.isFallback
          ? "Signed in with Google (Demo session active)"
          : "Signed in with Google successfully!",
        res.isFallback ? "info" : "success"
      );
      navigate("/");
    } else {
      addToast(res.error || "Google login failed", "error");
    }
    setLoading(false);
  };

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    addToast(`Password reset link dispatched to ${resetEmail || email}`, "info");
    setShowForgotModal(false);
  };

  const handleSaveServer = (e) => {
    e.preventDefault();
    let cleaned = serverUrl.trim();
    if (cleaned) {
      if (!cleaned.startsWith("http")) {
        cleaned = `http://${cleaned}`;
      }
      localStorage.setItem("regenera_custom_api_url", cleaned);
      addToast(`API target updated to: ${cleaned}`, "success");
    } else {
      localStorage.removeItem("regenera_custom_api_url");
      addToast("Reset API target to auto-detected default", "info");
    }
    setShowServerModal(false);
  };

  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus(null);
    try {
      let target = serverUrl.trim();
      if (!target.startsWith("http")) target = `http://${target}`;
      const healthUrl = target.endsWith("/api") ? `${target}/health` : `${target}/api/health`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(healthUrl, { method: "GET", signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        setConnectionStatus({ success: true, message: "✓ Connected! Server responded (200 OK)." });
      } else {
        setConnectionStatus({ success: false, message: `✗ Server error: HTTP ${res.status}` });
      }
    } catch (err) {
      setConnectionStatus({
        success: false,
        message: "✗ Unreachable! Ensure phone and PC are connected to the same Wi-Fi network.",
      });
    } finally {
      setTestingConnection(false);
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
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-center gap-2">
            <span>Enterprise Periodontal Platform</span>
            <span className="px-2 py-0.5 bg-blue-500/20 border border-blue-500/30 text-blue-300 rounded-full text-[10px] font-mono">v2.0 Mobile</span>
          </p>
        </div>

        {/* Card Form */}
        <div className="bg-slate-800/80 backdrop-blur-xl border border-slate-700/80 rounded-3xl p-8 shadow-2xl">
          <div className="flex border-b border-slate-700 mb-6">
            <button
              onClick={() => setIsRegister(false)}
              className={`flex-1 pb-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                !isRegister ? "text-blue-400 border-b-2 border-blue-500" : "text-slate-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => setIsRegister(true)}
              className={`flex-1 pb-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                isRegister ? "text-blue-400 border-b-2 border-blue-500" : "text-slate-400 hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>

          {!isRegister && (
            <div className="mb-5 p-3 bg-slate-900/60 border border-slate-700/60 rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Quick Fill Demo Account</span>
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEmail("dr.smith@regeneratrack.ai");
                    setPassword("SecurePassword123!");
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
                    email === "dr.smith@regeneratrack.ai"
                      ? "bg-blue-600/30 border-blue-500 text-blue-300"
                      : "bg-slate-800 border-slate-700 text-slate-300 hover:text-white"
                  }`}
                >
                  Doctor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@regeneratrack.ai");
                    setPassword("AdminPassword123!");
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
                    email === "admin@regeneratrack.ai"
                      ? "bg-blue-600/30 border-blue-500 text-blue-300"
                      : "bg-slate-800 border-slate-700 text-slate-300 hover:text-white"
                  }`}
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("researcher@regeneratrack.ai");
                    setPassword("ResearchPassword123!");
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
                    email === "researcher@regeneratrack.ai"
                      ? "bg-blue-600/30 border-blue-500 text-blue-300"
                      : "bg-slate-800 border-slate-700 text-slate-300 hover:text-white"
                  }`}
                >
                  Researcher
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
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
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Hospital Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dr.smith@regeneratrack.ai"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Role Designation</label>
                <div className="grid grid-cols-3 gap-2">
                  {["doctor", "admin", "researcher"].map((r) => (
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
              </div>
            )}

            {!isRegister && (
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-0"
                  />
                  <span>Remember session</span>
                </label>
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
                  <span>{isRegister ? "Complete Registration" : "Authenticate Session"}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="relative my-4 flex items-center justify-center">
              <div className="border-t border-slate-700/80 w-full"></div>
              <span className="bg-slate-800/90 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest absolute">
                Or Continue With
              </span>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-900/90 hover:bg-slate-950 border border-slate-700 hover:border-slate-600 text-white font-medium rounded-xl shadow-md flex items-center justify-center gap-2.5 transition-all text-xs"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Sign in with Google</span>
            </button>
          </form>
        </div>

        {/* API Server Target Button */}
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setShowServerModal(true)}
            className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-blue-400 transition-colors"
          >
            <Server className="w-3.5 h-3.5" />
            <span>API Target: <span className="font-mono text-slate-300">{serverUrl}</span></span>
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
                placeholder="dr.smith@regeneratrack.ai"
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

      {/* Server Target Settings Modal */}
      {showServerModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold text-white">Backend Server Target</h3>
              </div>
              <span className="text-[10px] font-mono bg-slate-900 px-2 py-1 rounded text-slate-400">Mobile Config</span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              If your phone is on Wi-Fi or mobile data, select or enter your host PC endpoint:
            </p>

            {/* Quick Presets */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Quick Presets</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setServerUrl(`http://${window.location.hostname || "localhost"}:8000/api`)}
                  className="p-2 text-left bg-slate-900/80 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-xs"
                >
                  <div className="font-semibold text-white">Local Host / Network</div>
                  <div className="text-[10px] font-mono text-slate-400">{window.location.hostname || "localhost"}:8000</div>
                </button>
                <button
                  type="button"
                  onClick={() => setServerUrl("http://10.0.2.2:8000/api")}
                  className="p-2 text-left bg-slate-900/80 hover:bg-slate-900 border border-slate-700/80 rounded-xl text-xs"
                >
                  <div className="font-semibold text-white">Android Emulator</div>
                  <div className="text-[10px] font-mono text-slate-400">10.0.2.2:8000</div>
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveServer} className="space-y-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Target Endpoint URL</label>
                <input
                  type="text"
                  required
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="http://10.248.21.93:8000/api"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>

              {/* Diagnostic Status Box */}
              {connectionStatus && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-medium border ${
                    connectionStatus.success
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                  }`}
                >
                  {connectionStatus.message}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testingConnection}
                  className="px-3 py-2 text-xs font-semibold bg-slate-700 hover:bg-slate-600 text-white rounded-xl flex items-center gap-1.5 transition-all"
                >
                  {testingConnection ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span>Test Connection</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowServerModal(false)}
                    className="px-3 py-2 text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-500 shadow-md shadow-blue-600/30"
                  >
                    Save & Connect
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
