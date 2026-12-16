import { useState, useEffect, useRef } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import {
  LayoutGrid,
  Users,
  Plus,
  Disc,
  TrendingUp,
  SlidersHorizontal,
  Calendar,
  BarChart2,
  Sun,
  Moon,
  LogOut,
  FileText,
  Settings,
  UserCircle,
  KeyRound,
  ShieldCheck,
  ChevronUp,
  X,
} from "lucide-react";

export function BrandMark({ size = "md" }) {
  const boxCls = size === "lg" ? "w-9 h-9 rounded-lg" : "w-8 h-8 rounded-lg";
  return (
    <div className={`${boxCls} bg-[#0D7A83] flex items-center justify-center shrink-0 shadow-sm`}>
      <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 4c-2.5 0-4 2-4 4.8 0 2.5.9 4.5 1.8 7.5.5 1.7 1.2 3.7 2.4 3.7 1.1 0 1.4-2 2.2-4.2.5-1.3 1.4-2.1 2.6-2.1s2.1.8 2.6 2.1c.8 2.2 1.1 4.2 2.2 4.2 1.2 0 1.9-2 2.4-3.7.9-3 1.8-5 1.8-7.5C21 6 19.5 4 17 4c-1.8 0-3.2 1-5 1s-3.2-1-5-1Z" />
        <path d="M9.5 10.2c1.2-1 3.8-1 5 0" />
      </svg>
    </div>
  );
}

export default function Sidebar({ mobileOpen = false, onClose }) {
  const { user, logout, role } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileContainerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileContainerRef.current && !profileContainerRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const primaryNav = [
    { label: "Dashboard", path: "/", icon: LayoutGrid },
    { label: "Patients", path: "/patients", icon: Users },
    { label: "New case", path: "/patients/register", icon: Plus },
    { label: "CBCT analysis", path: "/upload-cbct", icon: Disc },
    { label: "Predictions", path: "/prediction", icon: TrendingUp },
    { label: "Simulator", path: "/simulator", icon: SlidersHorizontal },
    { label: "Follow-up", path: "/history", icon: Calendar },
    { label: "Model insights", path: "/analytics", icon: BarChart2 },
  ];

  const secondaryNav = [
    { label: "Reports", path: "/reports", icon: FileText },
    { label: "Profile", path: "/profile", icon: UserCircle },
    { label: "Settings", path: "/settings", icon: Settings },
  ];

  const displayName = user?.displayName || user?.full_name || "Dr. Arjun Menon";
  const initials =
    displayName
      .replace(/^Dr\.\s*/i, "")
      .split(/[\s.@]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("") || "AM";

  const roleLabel =
    role === "admin"
      ? "Administrator"
      : role === "researcher"
      ? "Researcher"
      : "Periodontist";

  const goTo = (targetPath) => {
    setProfileMenuOpen(false);
    if (onClose) onClose();
    navigate(targetPath);
  };

  const navContent = (
    <aside className="w-[228px] bg-[#0B1F33] text-slate-300 flex flex-col h-full select-none shrink-0">
      {/* Brand Row */}
      <div className="px-5 pt-5 pb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-[16px] font-bold text-white tracking-tight">
            RegeneraTrack
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="md:hidden p-1 text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Primary Menu matching PDF Pages 2-5 */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {primaryNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors ${
                  isActive
                    ? "bg-[#17334E] text-white font-semibold"
                    : "text-slate-300/85 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <Icon className="w-[17px] h-[17px] opacity-85 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/10 space-y-1">
          {secondaryNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2 rounded-lg text-[12.5px] font-medium transition-colors ${
                    isActive
                      ? "bg-[#17334E] text-white font-semibold"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                  }`
                }
              >
                <Icon className="w-4 h-4 opacity-75 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Interactive Bottom-Left Corner Profile Card + Popover */}
      <div ref={profileContainerRef} className="relative p-3.5 border-t border-white/10">
        {profileMenuOpen && (
          <div className="absolute bottom-[calc(100%+8px)] left-3 right-3 bg-[#102942] border border-white/15 rounded-xl shadow-2xl overflow-hidden z-50 text-xs">
            <div className="px-3.5 py-3 border-b border-white/10">
              <p className="font-bold text-white truncate">{displayName}</p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {user?.email || user?.phoneNumber}
              </p>
              <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0D7A83]/25 text-teal-300">
                {user?.emailVerified || user?.phoneNumber ? "Verified Account" : "Verification Pending"}
              </span>
            </div>

            <div className="p-1.5 space-y-0.5">
              <button
                type="button"
                onClick={() => goTo("/profile")}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-slate-200 hover:bg-white/10 text-left transition-colors"
              >
                <UserCircle className="w-4 h-4 text-teal-400 shrink-0" />
                <span>View &amp; Edit Profile</span>
              </button>
              <button
                type="button"
                onClick={() => goTo("/profile?tab=security")}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-slate-200 hover:bg-white/10 text-left transition-colors"
              >
                <KeyRound className="w-4 h-4 text-teal-400 shrink-0" />
                <span>Password &amp; Security</span>
              </button>
              <button
                type="button"
                onClick={() => goTo("/profile?tab=activity")}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-slate-200 hover:bg-white/10 text-left transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
                <span>Linked Accounts &amp; Session</span>
              </button>
              <button
                type="button"
                onClick={() => goTo("/settings")}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-slate-200 hover:bg-white/10 text-left transition-colors"
              >
                <Settings className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Workspace Settings</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-rose-300 hover:bg-rose-500/15 text-left transition-colors"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            title="Open Clinician Profile Menu"
            aria-label="Open Clinician Profile Menu"
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName}
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-teal-400/40"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#0D7A83] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-white truncate leading-tight">
                {displayName}
              </p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{roleLabel}</p>
            </div>
            <ChevronUp
              className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                profileMenuOpen ? "rotate-180 text-white" : ""
              }`}
            />
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              title="Toggle Light / Dark Mode"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={logout}
              title="Logout Session"
              className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-white/10 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden md:block sticky top-0 h-screen z-30">{navContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={onClose} />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
