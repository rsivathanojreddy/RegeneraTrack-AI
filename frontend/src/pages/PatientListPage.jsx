import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getPatients } from "../services/firestore";
import { CLINICAL_DEMO_CASES, statusPillClasses } from "../data/demoCases";
import { useToast } from "../context/ToastContext";
import { Search, Plus } from "lucide-react";

const PAGE_SIZE = 8;

export default function PatientListPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [predictionFilter, setPredictionFilter] = useState("ALL");
  const [defectFilter, setDefectFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState(CLINICAL_DEMO_CASES);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const stored = await getPatients();
        const customRows = (stored || [])
          .filter((p) => p.full_name && !p.id?.startsWith("demo_patient_"))
          .map((p) => ({
            id: p.patient_id || p.id,
            full_name: p.full_name,
            age: p.age || 45,
            gender: (p.gender || "Female")[0],
            site: p.site || "36 distal",
            defect: p.defect || "3-wall",
            completeness: 100,
            probability: 78,
            status: "Favourable",
            stage: "Planning",
            updated: "Just now",
            actionLabel: "Open",
            actionPath: `/upload-cbct?patient_id=${p.id}`,
          }));
        if (mounted && customRows.length > 0) {
          setRows([...customRows, ...CLINICAL_DEMO_CASES]);
        }
      } catch {
        // Keep demo list if offline
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        r.full_name.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.site.toLowerCase().includes(q);

      const matchStatus =
        statusFilter === "ALL" ||
        (statusFilter === "Surgery booked" && r.stage === "Surgery booked") ||
        (statusFilter === "Planning" && r.stage === "Planning") ||
        (statusFilter === "Data pending" && r.stage === "Data pending") ||
        (statusFilter === "Follow-up" && r.stage.includes("follow-up"));

      const matchPred =
        predictionFilter === "ALL" || r.status === predictionFilter;

      const matchDefect =
        defectFilter === "ALL" || r.defect === defectFilter;

      return matchSearch && matchStatus && matchPred && matchDefect;
    });
  }, [rows, search, statusFilter, predictionFilter, defectFilter]);

  const totalCatalogCount = rows.length === CLINICAL_DEMO_CASES.length ? 126 : rows.length + 118;
  const totalPages = 3;
  const displayed = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const exportCsv = () => {
    const header = ["Patient", "ID", "Site", "Defect", "Data completeness", "Prediction", "Stage", "Updated"];
    const csvRows = [header.join(",")];
    filtered.forEach((r) => {
      const predStr = r.probability !== null ? `${r.probability}% ${r.status}` : "Pending";
      csvRows.push(
        [r.full_name, r.id, r.site, r.defect, `${r.completeness}%`, predStr, r.stage, r.updated]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      );
    });
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "regeneratrack_patient_registry.csv";
    link.click();
    URL.revokeObjectURL(url);
    addToast("Patient registry exported to CSV", "success");
  };

  const probBadge = (row) => {
    if (row.probability === null) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#E0F2FE] text-[#0369A1]">
          Pending
        </span>
      );
    }
    return (
      <span
        className={`inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold tabular-nums ${statusPillClasses(
          row.status
        )}`}
      >
        {row.probability}% {row.status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Row (PDF Page 3) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
            Patient registry
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            Intrabony defect cases under your care
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={exportCsv}
            className="px-4 py-2 bg-white dark:bg-[#132234] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-[13px] font-semibold rounded-lg transition-colors"
          >
            Export CSV
          </button>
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

      {/* Registry Card */}
      <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        {/* Filter Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-5">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, ID or tooth"
              className="w-full pl-9 pr-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-[#0D7A83] outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="md:col-span-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-[#0D7A83] outline-none"
          >
            <option value="ALL">All statuses</option>
            <option value="Surgery booked">Surgery booked</option>
            <option value="Planning">Planning</option>
            <option value="Data pending">Data pending</option>
            <option value="Follow-up">Follow-up</option>
          </select>

          <select
            value={predictionFilter}
            onChange={(e) => {
              setPredictionFilter(e.target.value);
              setPage(1);
            }}
            className="md:col-span-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-[#0D7A83] outline-none"
          >
            <option value="ALL">Any prediction</option>
            <option value="Favourable">Favourable</option>
            <option value="Borderline">Borderline</option>
            <option value="Unfavourable">Unfavourable</option>
            <option value="Data pending">Pending</option>
          </select>

          <select
            value={defectFilter}
            onChange={(e) => {
              setDefectFilter(e.target.value);
              setPage(1);
            }}
            className="md:col-span-2 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-[#0D7A83] outline-none"
          >
            <option value="ALL">Any defect type</option>
            <option value="3-wall">3-wall</option>
            <option value="2-wall">2-wall</option>
            <option value="1-wall">1-wall</option>
            <option value="Combined">Combined</option>
          </select>
        </div>

        {/* Registry Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4">Patient</th>
                <th className="py-2.5 pr-4">Site</th>
                <th className="py-2.5 pr-4">Defect</th>
                <th className="py-2.5 pr-4">Data completeness</th>
                <th className="py-2.5 pr-4">Probability</th>
                <th className="py-2.5 pr-4">Stage</th>
                <th className="py-2.5 pr-4">Updated</th>
                <th className="py-2.5 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
              {displayed.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3.5 pr-4">
                    <p className="font-semibold text-slate-900 dark:text-white leading-snug">
                      {row.full_name}
                    </p>
                    <p className="text-[11.5px] text-slate-400 tabular-nums">
                      {row.id} &middot; {row.age} {row.gender}
                    </p>
                  </td>
                  <td className="py-3.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {row.site}
                  </td>
                  <td className="py-3.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {row.defect}
                  </td>
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-24 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0D7A83] rounded-full"
                          style={{ width: `${row.completeness}%` }}
                        />
                      </div>
                      <span className="text-[12px] text-slate-700 dark:text-slate-300 tabular-nums">
                        {row.completeness}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 whitespace-nowrap">{probBadge(row)}</td>
                  <td className="py-3.5 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {row.stage}
                  </td>
                  <td className="py-3.5 pr-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {row.updated}
                  </td>
                  <td className="py-3.5 text-right whitespace-nowrap">
                    <Link
                      to={row.actionPath}
                      className="text-[12.5px] font-semibold text-[#0D7A83] dark:text-teal-400 hover:underline"
                    >
                      {row.actionLabel}
                    </Link>
                  </td>
                </tr>
              ))}
              {displayed.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-400">
                    No matching patient cases found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer & Pagination */}
        <div className="pt-4 mt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12.5px] text-slate-500">
          <span>
            Showing {displayed.length ? 1 : 0} to {displayed.length} of{" "}
            {filtered.length < rows.length ? filtered.length : totalCatalogCount} cases
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Prev
            </button>
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                className={`w-8 h-8 rounded-lg font-semibold text-xs transition-colors ${
                  page === n
                    ? "bg-[#0D7A83] text-white"
                    : "border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <p className="text-[11.5px] text-slate-400">
        All patient names and values on this screen are illustrative demo data.
      </p>
    </div>
  );
}
