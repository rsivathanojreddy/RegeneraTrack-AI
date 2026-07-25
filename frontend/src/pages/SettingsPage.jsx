import { useState, useEffect } from "react";
import api from "../services/api";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import {
  Settings as SettingsIcon,
  Sun,
  Moon,
  Building2,
  Sliders,
  ShieldCheck,
  Bell,
  CheckCircle2,
  Lock,
} from "lucide-react";

export default function SettingsPage() {
  const { role } = useAuth();
  const { addToast } = useToast();

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

  const [settingsData, setSettingsData] = useState({
    hospital_name: "RegeneraTrack Dental Medical Center",
    ai_risk_threshold: 70.0,
    notification_enabled: true,
  });

  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      try {
        const setRes = await api.get("/settings/");
        setSettingsData(setRes.data);

        if (role === "admin") {
          const auditRes = await api.get("/settings/audit-logs");
          setAuditLogs(auditRes.data);
        }
      } catch (err) {
        console.error("Settings load error", err);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, [role]);

  const toggleDarkMode = (isDark) => {
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put("/settings/", settingsData);
      addToast("System settings updated successfully!", "success");
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to update settings (Admin privileges required)";
      addToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-gray-400">Loading settings...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Platform Settings & Security</h2>
        <p className="text-xs text-gray-500">
          Configure hospital profile, AI thresholds, theme preferences, and inspect security audit logs
        </p>
      </div>

      {/* Theme & Display Preferences */}
      <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft space-y-4">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Sun className="w-4 h-4 text-amber-500" />
          <span>Appearance & Theme Mode</span>
        </h3>

        <div className="grid grid-cols-2 gap-4 max-w-md">
          <button
            onClick={() => toggleDarkMode(false)}
            className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
              !darkMode
                ? "border-blue-600 bg-blue-50 dark:bg-blue-950/60 font-bold text-blue-600"
                : "border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800"
            }`}
          >
            <Sun className="w-5 h-5 text-amber-500" />
            <div>
              <p className="text-xs font-bold">Light Mode</p>
              <p className="text-[10px] text-gray-400">Clean medical SaaS white</p>
            </div>
          </button>

          <button
            onClick={() => toggleDarkMode(true)}
            className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
              darkMode
                ? "border-blue-600 bg-blue-950/80 font-bold text-blue-400"
                : "border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800"
            }`}
          >
            <Moon className="w-5 h-5 text-slate-300" />
            <div>
              <p className="text-xs font-bold">Dark Mode</p>
              <p className="text-[10px] text-gray-400">Sleek dark high contrast</p>
            </div>
          </button>
        </div>
      </div>

      {/* Hospital Configuration & AI Threshold Form */}
      <form onSubmit={handleSaveSettings} className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft space-y-5">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Building2 className="w-4 h-4 text-blue-600" />
          <span>Hospital Center & AI Threshold Configuration</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Hospital Center Name
            </label>
            <input
              type="text"
              value={settingsData.hospital_name || ""}
              onChange={(e) => setSettingsData({ ...settingsData, hospital_name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                AI Low Risk Threshold (%)
              </label>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                {settingsData.ai_risk_threshold}%
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="90"
              step="1"
              value={settingsData.ai_risk_threshold || 70}
              onChange={(e) => setSettingsData({ ...settingsData, ai_risk_threshold: Number(e.target.value) })}
              className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <input
            type="checkbox"
            id="notifications"
            checked={settingsData.notification_enabled}
            onChange={(e) => setSettingsData({ ...settingsData, notification_enabled: e.target.checked })}
            className="w-4 h-4 rounded text-blue-600 focus:ring-0 cursor-pointer"
          />
          <label htmlFor="notifications" className="text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
            Enable active clinical alert notifications for high-risk cases
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-all"
          >
            {saving ? "Saving..." : "Save Configuration"}
          </button>
        </div>
      </form>

      {/* Security Audit Logs (Admin Only Viewer) */}
      <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Security Audit Logs</span>
          </h3>
          <span className="text-[11px] text-gray-400 font-mono">Role: {role}</span>
        </div>

        {role !== "admin" ? (
          <div className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>Security Audit Logs are restricted to Admin role accounts. Log in with an admin profile to inspect full system security activity.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-800 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">User Email</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Resource Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs font-mono">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/40">
                    <td className="py-2.5 px-3 text-gray-500">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="py-2.5 px-3 font-semibold text-blue-600 dark:text-blue-400">{log.user_email || "System"}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[10px] font-bold text-gray-700 dark:text-gray-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-gray-600 dark:text-gray-400">{log.resource}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
