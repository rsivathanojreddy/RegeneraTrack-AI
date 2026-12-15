import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";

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
import AdminPage from "./pages/AdminPage";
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
  const { isEmailVerified } = useAuth();

  if (!isEmailVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white p-6 text-center">
        <div className="max-w-md w-full p-8 bg-slate-800 rounded-3xl shadow-xl space-y-4">
          <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="text-xl font-bold">Verification Required</h2>
          <p className="text-sm text-slate-400">
            You must verify your email address to access the clinical platform. Please check your inbox for the verification link.
          </p>
          <button 
            onClick={() => window.location.href = "/login"}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold mt-4 transition-colors"
          >
            Back to Login
          </button>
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

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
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
              <Route path="/result" element={<ResultPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/analytics" element={<RequireRole role="researcher"><AnalyticsPage /></RequireRole>} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/admin" element={<RequireRole role="admin"><AdminPage /></RequireRole>} />
            </Route>

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
