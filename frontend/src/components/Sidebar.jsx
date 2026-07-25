import { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  LayoutDashboard,
  Users,
  UserPlus,
  UploadCloud,
  Stethoscope,
  Activity,
  BrainCircuit,
  FileText,
  History,
  BarChart3,
  Settings,
  Sun,
  Moon,
  LogOut,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";

export default function Sidebar() {
  const { user, logout, role } = useAuth();
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("theme") === "dark" ||
      (!("theme" in localStorage) && window.matchMedia("(prefers-color-scheme: dark)").matches);
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [darkMode]);

  const toggleTheme = () => setDarkMode(!darkMode);

  const navItems = [
    { label: "Dashboard", path: "/", icon: LayoutDashboard },
    { label: "Patient Management", path: "/patients", icon: Users },
    { label: "Register Patient", path: "/patients/register", icon: UserPlus },
    { label: "CBCT Upload", path: "/upload-cbct", icon: UploadCloud },
    { label: "Clinical Data", path: "/clinical-data", icon: Stethoscope },
    { label: "Biomarkers", path: "/biomarkers", icon: Activity },
    { label: "Prediction", path: "/prediction", icon: BrainCircuit },
    { label: "Reports", path: "/reports", icon: FileText },
    { label: "History", path: "/history", icon: History },
    { label: "Analytics", path: "/analytics", icon: BarChart3 },
    { label: "Settings", path: "/settings", icon: Settings },
  ];

  const roleBadges = {
    doctor: { label: "Doctor", bg: "bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200" },
    admin: { label: "Admin", bg: "bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200" },
    researcher: { label: "Researcher", bg: "bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200" },
  };

  const currentBadge = roleBadges[role?.toLowerCase()] || roleBadges.doctor;

  return (
    <aside className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col h-screen sticky top-0 transition-colors z-30">
      {/* Brand Header */}
      <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 font-bold text-lg">
          R
        </div>
        <div>
          <h1 className="font-bold text-base text-gray-900 dark:text-white tracking-tight leading-none">
            RegeneraTrack <span className="text-blue-600 dark:text-blue-400">AI</span>
          </h1>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-medium">
            Enterprise Healthcare Platform
          </p>
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2">
          <p className="text-[10px] uppercase font-bold tracking-wider text-gray-400 dark:text-gray-500">
            Main Menu
          </p>
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/20 font-semibold"
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-gray-500 dark:text-gray-400"}`} />
                    <span>{item.label}</span>
                  </div>
                  {isActive && <ChevronRight className="w-4 h-4 text-white/80" />}
                </>
              )}
            </NavLink>
          );
        })}
      </div>

      {/* Footer User Profile & Theme Toggle */}
      <div className="p-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50 space-y-2">
        <div className="flex items-center justify-between px-2 py-1.5 rounded-lg">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center font-bold text-blue-700 dark:text-blue-300 text-sm">
              {user?.full_name ? user.full_name.charAt(0) : "D"}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                {user?.full_name || "Dr. User"}
              </p>
              <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${currentBadge.bg}`}>
                {currentBadge.label}
              </span>
            </div>
          </div>

          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg bg-gray-200/60 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors"
            title="Toggle Light / Dark Mode"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
        </div>

        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout Session</span>
        </button>
      </div>
    </aside>
  );
}
