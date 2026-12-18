import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider, useToast } from "./context/ToastContext";
import { ThemeProvider } from "./context/ThemeContext";
import { hideSplashSafely, registerAndroidBackButton } from "./utils/mobileBridge";

import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import PatientListPage from "./pages/PatientListPage";
import PatientRegistrationPage from "./pages/PatientRegistrationPage";
import UploadCBCTPage from "./pages/UploadCBCTPage";
import ClinicalDataPage from "./pages/ClinicalDataPage";
import BiomarkersPage from "./pages/BiomarkersPage";
import PredictionPage from "./pages/PredictionPage";
import ResultPage from "./pages/ResultPage";
import ReportsPage from "./pages/ReportsPage";
import HistoryPage from "./pages/HistoryPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import SettingsPage from "./pages/SettingsPage";
import ProfilePage from "./pages/ProfilePage";
import AdminPage from "./pages/AdminPage";
import SimulatorPage from "./pages/SimulatorPage";
import { ShieldAlert } from "lucide-react";

// Base Guard: Must be authenticated
function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return null; // Avoid flashing protected content

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
}

// Verification Guard: Must have verified email or phone
function RequireVerified({ children }) {
  const { isEmailVerified, user, resendEmailVerification, refreshVerificationStatus, logout } = useAuth();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState("");

  if (!isEmailVerified) {
    const handleResend = async () => {
      setSending(true);
      const res = await resendEmailVerification();
      setNotice(res.success ? res.message : res.error);
      setSending(false);
    };

    const handleRefresh = async () => {
      setChecking(true);
      const ok = await refreshVerificationStatus();
      if (!ok) {
        setNotice("Email is not verified yet. Please click the link sent to your inbox (and check Spam/Junk).");
      }
      setChecking(false);
    };

    const handleBackToLogin = async () => {
      await logout();
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B1F33] text-white p-6 text-center">
        <div className="max-w-md w-full p-8 bg-[#122942] border border-white/10 rounded-2xl shadow-xl space-y-4">
          <ShieldAlert className="w-12 h-12 text-amber-400 mx-auto" />
          <h2 className="text-xl font-bold">Verify your email address</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            A verification link was sent to <strong>{user?.email}</strong>. Click the link in your inbox (or Spam folder) to activate your workspace.
          </p>
          {notice && (
            <div className="p-3 rounded-lg bg-[#0D7A83]/20 border border-teal-400/30 text-teal-200 text-xs">
              {notice}
            </div>
          )}
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              disabled={checking}
              onClick={handleRefresh}
              className="w-full px-5 py-2.5 bg-[#0D7A83] hover:bg-[#0A636B] text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {checking ? "Checking..." : "I've verified my email — Continue"}
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={handleResend}
              className="w-full px-5 py-2.5 bg-white/10 hover:bg-white/15 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {sending ? "Sending..." : "Resend verification email"}
            </button>
            <button
              type="button"
              onClick={handleBackToLogin}
              className="px-4 py-2 text-slate-400 hover:text-white text-xs font-medium mt-1 transition-colors"
            >
              Sign out &amp; return to login
            </button>
          </div>
        </div>
      </div>
    );
  }
  return children;
}

// Role Guard: Must possess the required role
function RequireRole({ role: requiredRole, children }) {
  const { role } = useAuth();

  if (role !== requiredRole && role !== "admin") { // Admin inherently passes all role checks
    return (
      <div className="p-8 text-center">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">403 Access Denied</h2>
        <p className="text-gray-500 mt-2">You do not have the required permissions to view this resource.</p>
      </div>
    );
  }
  return children;
}

function AndroidLifecycleBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addToast } = useToast();

  useEffect(() => {
    hideSplashSafely();
  }, []);

  useEffect(() => {
    const isRootRoute = location.pathname === "/" || location.pathname === "/login";
    let warned = false;
    return registerAndroidBackButton({
      onNavigateBack: () => {
        if (!isRootRoute) {
          navigate(-1);
          return true;
        }
        return false;
      },
      shouldConfirmExit: () => {
        if (!warned) {
          warned = true;
          addToast("Press back again to exit RegeneraTrack AI", "info");
          setTimeout(() => {
            warned = false;
          }, 2000);
        }
        return true;
      },
    });
  }, [location.pathname, navigate, addToast]);

  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
          <AndroidLifecycleBridge />
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* Authenticated SaaS Dashboard Layout */}
            <Route
              element={
                <RequireAuth>
                  <RequireVerified>
                    <Layout />
                  </RequireVerified>
                </RequireAuth>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/patients" element={<PatientListPage />} />
              <Route path="/patients/register" element={<RequireRole role="doctor"><PatientRegistrationPage /></RequireRole>} />
              <Route path="/upload-cbct" element={<RequireRole role="doctor"><UploadCBCTPage /></RequireRole>} />
              <Route path="/clinical-data" element={<RequireRole role="doctor"><ClinicalDataPage /></RequireRole>} />
              <Route path="/biomarkers" element={<RequireRole role="doctor"><BiomarkersPage /></RequireRole>} />
              <Route path="/prediction" element={<RequireRole role="doctor"><PredictionPage /></RequireRole>} />
              <Route path="/simulator" element={<RequireRole role="doctor"><SimulatorPage /></RequireRole>} />
              <Route path="/result" element={<ResultPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/analytics" element={<RequireRole role="researcher"><AnalyticsPage /></RequireRole>} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/admin" element={<RequireRole role="admin"><AdminPage /></RequireRole>} />
            </Route>

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}
