import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import {
  User,
  KeyRound,
  ShieldCheck,
  Mail,
  Building2,
  Stethoscope,
  Camera,
  CheckCircle2,
  AlertCircle,
  Download,
  LogOut,
  Sun,
  Moon,
} from "lucide-react";

export default function ProfilePage() {
  const {
    user,
    role,
    updateUserProfile,
    changePassword,
    resetPassword,
    resendEmailVerification,
    refreshVerificationStatus,
    logout,
  } = useAuth();
  const { darkMode, setDarkMode } = useTheme();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get("tab") || "details";
  const [activeTab, setActiveTab] = useState(
    ["details", "security", "activity"].includes(initialTab) ? initialTab : "details"
  );

  useEffect(() => {
    const qTab = searchParams.get("tab");
    if (qTab && ["details", "security", "activity"].includes(qTab)) {
      setActiveTab(qTab);
    }
  }, [searchParams]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === "details" ? {} : { tab });
  };

  // Profile Details State
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [photoURL, setPhotoURL] = useState(user?.photoURL || "");
  const [specialty, setSpecialty] = useState(user?.specialty || "Periodontology & Implantology");
  const [institution, setInstitution] = useState(user?.institution || "Demo Dental Institute");
  const [licenseNumber, setLicenseNumber] = useState(user?.licenseNumber || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [defaultProtocol, setDefaultProtocol] = useState(
    user?.defaultProtocol || "EMD + Xenograft (MIMS)"
  );
  const [bio, setBio] = useState(user?.bio || "");
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.notificationsEnabled ?? true
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [updatingPwd, setUpdatingPwd] = useState(false);
  const [verifBusy, setVerifBusy] = useState(false);

  const initials =
    (displayName || user?.email || "AM")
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

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      addToast("Please choose an avatar image smaller than 1.5 MB.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      setPhotoURL(dataUrl);
      const res = await updateUserProfile({ photoURL: dataUrl });
      if (res.success) addToast("Profile photo updated.", "success");
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    if (!displayName.trim()) {
      addToast("Full name cannot be empty.", "error");
      return;
    }
    setSavingProfile(true);
    const res = await updateUserProfile({
      displayName: displayName.trim(),
      photoURL,
      specialty,
      institution,
      licenseNumber,
      phone,
      defaultProtocol,
      bio,
      notificationsEnabled,
    });
    if (res.success) {
      addToast(res.message, "success");
    } else {
      addToast(res.error, "error");
    }
    setSavingProfile(false);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      addToast("New password must be at least 6 characters.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      addToast("New passwords do not match.", "error");
      return;
    }
    setUpdatingPwd(true);
    const res = await changePassword(currentPassword, newPassword);
    if (res.success) {
      addToast(res.message, "success");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      addToast(res.error, "error");
    }
    setUpdatingPwd(false);
  };

  const handleSendReset = async () => {
    if (!user?.email) return;
    const res = await resetPassword(user.email);
    if (res.success) addToast(res.message, "success");
    else addToast(res.error, "error");
  };

  const handleResendVerification = async () => {
    setVerifBusy(true);
    const res = await resendEmailVerification();
    if (res.success) addToast(res.message, "success");
    else addToast(res.error, "error");
    setVerifBusy(false);
  };

  const handleRefreshVerification = async () => {
    setVerifBusy(true);
    const verified = await refreshVerificationStatus();
    addToast(
      verified ? "Email address confirmed verified!" : "Verification still pending in inbox.",
      verified ? "success" : "error"
    );
    setVerifBusy(false);
  };

  const handleExportProfileJson = () => {
    const payload = {
      uid: user?.uid,
      email: user?.email,
      displayName,
      role: roleLabel,
      emailVerified: !!user?.emailVerified,
      specialty,
      institution,
      licenseNumber,
      phone,
      defaultProtocol,
      bio,
      providers: user?.providers || [],
      createdAt: user?.createdAt,
      lastLoginAt: user?.lastLoginAt,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "regeneratrack_profile.json";
    a.click();
    URL.revokeObjectURL(url);
    addToast("Profile data exported as JSON.", "success");
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
            Clinician Profile
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            Manage personal credentials, clinical preferences, password security, and active session details.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportProfileJson}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-[#132234] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-[13px] font-semibold rounded-lg transition-colors self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Export Profile Data</span>
        </button>
      </div>

      {/* Top Profile Identity Banner Card */}
      <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="relative shrink-0">
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                className="w-20 h-20 rounded-full object-cover border-2 border-[#0D7A83]"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-[#0D7A83] text-white text-2xl font-bold flex items-center justify-center">
                {initials}
              </div>
            )}
            <label
              title="Upload Profile Photo"
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#0B1F33] border border-white/20 text-white flex items-center justify-center cursor-pointer hover:bg-[#0D7A83] transition-colors shadow"
            >
              <Camera className="w-3.5 h-3.5" />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {displayName || user?.email}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0D7A83]/15 text-[#0D7A83] dark:text-teal-300">
                {roleLabel}
              </span>
              {user?.emailVerified || user?.phoneNumber ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E7F6EC] text-[#1D7A42] dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300">
                  <AlertCircle className="w-3 h-3" />
                  Verification Pending
                </span>
              )}
            </div>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                {user?.email || user?.phoneNumber}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                {institution}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5" />
                {specialty}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-300 dark:border-rose-800/70 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors self-start md:self-center"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 text-[13.5px] font-semibold">
        {[
          { key: "details", label: "Personal & Clinical Details", icon: User },
          { key: "security", label: "Password & Security", icon: KeyRound },
          { key: "activity", label: "Linked Accounts & Preferences", icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => switchTab(t.key)}
              className={`pb-3 border-b-2 inline-flex items-center gap-2 transition-colors ${
                active
                  ? "border-[#0D7A83] text-[#0D7A83] dark:text-teal-400"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Personal & Clinical Details */}
      {activeTab === "details" && (
        <form
          onSubmit={handleSaveDetails}
          className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Full Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Dr. Arjun Menon"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Institutional Work Email
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-sm text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Clinical Specialty
              </label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Hospital / Dental Institute
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Dental Council / Registration No.
              </label>
              <input
                type="text"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                placeholder="DCI-PERIO-2026-4410"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Contact Phone
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Preferred Surgical Protocol
              </label>
              <select
                value={defaultProtocol}
                onChange={(e) => setDefaultProtocol(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              >
                <option>EMD + Xenograft (MIMS)</option>
                <option>GTR with Collagen Membrane</option>
                <option>Minimally Invasive Flap (MIST)</option>
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Avatar Image URL (optional)
              </label>
              <input
                type="url"
                value={photoURL.startsWith("data:") ? "" : photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="https://example.org/avatar.jpg"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Clinical Bio &amp; Signature Notes (used in exported patient PDFs)
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Senior Periodontist focusing on intrabony defect regeneration and CBCT biomodulation..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-lg bg-[#0D7A83] hover:bg-[#0A636B] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              {savingProfile ? "Saving Profile..." : "Save Profile Changes"}
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Password & Security */}
      {activeTab === "security" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={handleChangePassword}
            className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Update Account Password
              </h3>
              <button
                type="button"
                onClick={() => setShowPwdFields((v) => !v)}
                className="text-xs font-semibold text-[#0D7A83] dark:text-teal-400 hover:underline"
              >
                {showPwdFields ? "Hide" : "Show"}
              </button>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Current Password
              </label>
              <input
                type={showPwdFields ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                New Password
              </label>
              <input
                type={showPwdFields ? "text" : "password"}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Confirm New Password
              </label>
              <input
                type={showPwdFields ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleSendReset}
                className="text-xs font-semibold text-[#0D7A83] dark:text-teal-400 hover:underline"
              >
                Send password reset email instead
              </button>
              <button
                type="submit"
                disabled={updatingPwd}
                className="px-4 py-2 rounded-lg bg-[#0D7A83] hover:bg-[#0A636B] text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {updatingPwd ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Email Verification &amp; Access Controls
            </h3>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Verification Status</span>
                <span
                  className={`font-bold ${
                    user?.emailVerified ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"
                  }`}
                >
                  {user?.emailVerified ? "Verified Email" : "Pending Verification"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Assigned Workspace Role</span>
                <span className="font-bold text-slate-900 dark:text-white">{roleLabel}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Account UID</span>
                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  {user?.uid || "N/A"}
                </span>
              </div>
            </div>

            {!user?.emailVerified && user?.email && (
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={verifBusy}
                  onClick={handleResendVerification}
                  className="px-4 py-2 rounded-lg bg-[#0D7A83] hover:bg-[#0A636B] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {verifBusy ? "Sending..." : "Resend Verification Email"}
                </button>
                <button
                  type="button"
                  disabled={verifBusy}
                  onClick={handleRefreshVerification}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                >
                  Refresh Status
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Linked Accounts & Preferences */}
      {activeTab === "activity" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Connected Authentication Providers
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {[
                { id: "password", label: "Institutional Email & Password" },
                { id: "google.com", label: "Institutional SSO (Google)" },
                { id: "phone", label: "Two-Factor SMS OTP" },
              ].map((p) => {
                const connected = (user?.providers || []).includes(p.id);
                return (
                  <div key={p.id} className="py-3 flex items-center justify-between">
                    <span className="font-medium text-slate-700 dark:text-slate-200">{p.label}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-semibold ${
                        connected
                          ? "bg-[#E7F6EC] text-[#1D7A42] dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {connected ? "Connected" : "Not linked"}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1.5 text-slate-500 dark:text-slate-400">
              <p>
                <strong className="text-slate-700 dark:text-slate-200">Account Created:</strong>{" "}
                {user?.createdAt || "N/A"}
              </p>
              <p>
                <strong className="text-slate-700 dark:text-slate-200">Last Sign-In:</strong>{" "}
                {user?.lastLoginAt || "Current session"}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Workspace Theme &amp; Alert Preferences
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDarkMode(false)}
                className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 text-xs font-semibold transition-colors ${
                  !darkMode
                    ? "border-[#0D7A83] bg-[#0D7A83]/10 text-[#0D7A83] dark:text-teal-300"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Sun className="w-4 h-4 text-amber-500" />
                <span>Light Theme</span>
              </button>
              <button
                type="button"
                onClick={() => setDarkMode(true)}
                className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 text-xs font-semibold transition-colors ${
                  darkMode
                    ? "border-[#0D7A83] bg-[#0D7A83]/15 text-teal-300"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Moon className="w-4 h-4 text-indigo-400" />
                <span>Dark Theme</span>
              </button>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={async (e) => {
                  const next = e.target.checked;
                  setNotificationsEnabled(next);
                  await updateUserProfile({ notificationsEnabled: next });
                  addToast("Notification preference saved.", "success");
                }}
                className="w-4 h-4 accent-[#0D7A83]"
              />
              <span>Notify me of CBCT motion artefact alerts and 6-month re-entry reminders</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
