import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getPatients } from "../services/firestore";
import {
  CLINICAL_DEMO_CASES,
  MONTHLY_PREDICTIONS,
  UPCOMING_SURGERIES,
  statusPillClasses,
} from "../data/demoCases";
import { Search, Plus } from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [worklist, setWorklist] = useState(CLINICAL_DEMO_CASES.slice(0, 5));

  const rawName = user?.displayName || user?.full_name || "Dr. Arjun Menon";
  const lastToken = rawName.trim().split(/\s+/).pop() || "Menon";

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  useEffect(() => {
    let mounted = true;
    async function hydrateWorklist() {
      try {
        const stored = await getPatients();
        const customRows = (stored || [])
          .filter((p) => p.full_name && !p.id?.startsWith("demo_patient_"))
          .slice(0, 2)
          .map((p) => ({
            id: p.patient_id || p.id,
            full_name: p.full_name,
            age: p.age || 45,
            gender: (p.gender || "Female")[0],
            site: p.site || "36 distal",
            completeness: 100,
            probLabel: "78% (70 to 85)",
            status: "Favourable",
            actionLabel: "Open",
            actionPath: `/upload-cbct?patient_id=${p.id}`,
          }));
        if (mounted && customRows.length > 0) {
          setWorklist([...customRows, ...CLINICAL_DEMO_CASES].slice(0, 5));
        }
      } catch {
        // Keep curated worklist on fallback
      }
    }
    hydrateWorklist();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(
      searchTerm.trim()
        ? `/patients?search=${encodeURIComponent(searchTerm.trim())}`
        : "/patients"
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header Row (PDF Page 2) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
            {greeting}, Dr. {lastToken}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            Tuesday, 15 December 2026 &middot; Demo Dental Institute, Periodontics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search patient, ID or tooth"
              className="w-64 sm:w-72 pl-9 pr-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-[#0D7A83] outline-none"
            />
          </form>
          <button
            type="button"
            onClick={() => navigate("/patients/register")}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0D7A83] hover:bg-[#0A636B] text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New case</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
            Awaiting baseline data
          </p>
          <p className="text-[28px] font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums leading-tight">
            4
          </p>
          <p className="text-[12px] text-slate-400 mt-1">
            2 missing CBCT, 2 missing biomarkers
          </p>
        </div>

        <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
            Predictions this month
          </p>
          <p className="text-[28px] font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums leading-tight">
            38
          </p>
          <p className="text-[12px] text-[#0D7A83] dark:text-teal-400 font-medium mt-1">
            +6 versus November
          </p>
        </div>

        <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
            Mean predicted success
          </p>
          <p className="text-[28px] font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums leading-tight">
            71%
          </p>
          <p className="text-[12px] text-slate-400 mt-1">
            Across active surgical candidates
          </p>
        </div>

        <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
            Follow-ups due in 14 days
          </p>
          <p className="text-[28px] font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums leading-tight">
            7
          </p>
          <p className="text-[12px] text-slate-400 mt-1">
            3 are 6-month re-entries
          </p>
        </div>
      </div>

      {/* Main Content Split: Surgical Worklist + Predictions Chart & Needs Attention */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Surgical Worklist */}
        <div className="xl:col-span-2 bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Surgical worklist
            </h2>
            <Link
              to="/patients"
              className="text-[12.5px] font-semibold text-[#0D7A83] dark:text-teal-400 hover:underline"
            >
              View all patients
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Patient</th>
                  <th className="py-2.5 pr-4">Site</th>
                  <th className="py-2.5 pr-4">Data ready</th>
                  <th className="py-2.5 pr-4">Success probability</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {worklist.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-white leading-snug">
                        {row.full_name}
                      </p>
                      <p className="text-[11.5px] text-slate-400 tabular-nums">
                        {row.id} &middot; {row.age} {row.gender}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.site}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 dark:text-slate-300 tabular-nums">
                      {row.completeness}%
                    </td>
                    <td className="py-3 pr-4 text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {row.probLabel.includes("%") ? (
                        <>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {row.probLabel.split(" ")[0]}
                          </span>{" "}
                          <span className="text-slate-400">
                            {row.probLabel.slice(row.probLabel.indexOf(" ") + 1)}
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400">{row.probLabel}</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${statusPillClasses(
                          row.status
                        )}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <Link
                        to={row.actionPath}
                        className="text-[12.5px] font-semibold text-[#0D7A83] dark:text-teal-400 hover:underline"
                      >
                        {row.actionLabel}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Predictions Per Month & Needs Attention */}
        <div className="space-y-5">
          {/* Predictions per month */}
          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white mb-4">
              Predictions per month
            </h2>
            <div className="relative flex items-end gap-3 h-36 pl-7 pr-2 pt-2 border-b border-slate-100 dark:border-slate-800">
              {/* Y-Axis ticks */}
              <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between text-[10.5px] text-slate-400 tabular-nums py-1">
                <span>40</span>
                <span>20</span>
                <span>0</span>
              </div>
              {MONTHLY_PREDICTIONS.map((bar, idx) => {
                const heightPct = Math.round((bar.count / 42) * 100);
                const isLatest = idx === MONTHLY_PREDICTIONS.length - 1;
                return (
                  <div key={bar.month} className="flex-1 flex flex-col items-center justify-end h-full">
                    <div
                      title={`${bar.month}: ${bar.count} predictions`}
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[30px] rounded-t-md transition-all ${
                        isLatest
                          ? "bg-[#0D7A83]"
                          : "bg-[#9AD0D4] dark:bg-teal-800/70"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between pl-7 pr-2 pt-2 text-[11px] text-slate-400">
              {MONTHLY_PREDICTIONS.map((bar) => (
                <span key={bar.month} className="flex-1 text-center">
                  {bar.month}
                </span>
              ))}
            </div>
          </div>

          {/* Needs attention */}
          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Needs attention
            </h2>
            <div className="flex items-start gap-3">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF3C7] text-[#B45309] shrink-0 mt-0.5">
                Quality
              </span>
              <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                CBCT for RT-24811 has motion artefact near the palatal plate. Re-scan advised.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E0F2FE] text-[#0369A1] shrink-0 mt-0.5">
                Reminder
              </span>
              <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                6-month re-entry for RT-24602 is due on 21 December.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Regenerative Surgeries */}
      <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white mb-4">
          Upcoming regenerative surgeries
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {UPCOMING_SURGERIES.map((item) => (
            <div
              key={item.slot}
              className="rounded-lg border border-slate-200 dark:border-slate-700/80 p-4 bg-slate-50/40 dark:bg-slate-900/40"
            >
              <p className="text-[11.5px] text-slate-400 font-medium">{item.slot}</p>
              <p className="text-[13.5px] font-bold text-slate-900 dark:text-white mt-1">
                {item.patient} &middot; {item.site}
              </p>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">{item.plan}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="text-[11.5px] text-slate-400">
        All patient names and values on this screen are illustrative demo data.
      </p>
    </div>
  );
}
