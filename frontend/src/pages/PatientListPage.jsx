import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getPatients } from "../services/firestore";
import { useToast } from "../context/ToastContext";
import {
  Users,
  Search,
  Filter,
  Plus,
  Brain,
  Stethoscope,
  Activity,
  UploadCloud,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  UserCheck,
} from "lucide-react";

export default function PatientListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter state
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [genderFilter, setGenderFilter] = useState("");
  const [smokingFilter, setSmokingFilter] = useState("");
  const [sortField, setSortField] = useState("created_at");
  const [sortAsc, setSortAsc] = useState(false);

  // Pagination state
  const [page, setPage] = useState(1);
  const limit = 10;

  useEffect(() => {
    fetchPatients();
  }, [search, genderFilter, smokingFilter]);

  async function fetchPatients() {
    setLoading(true);
    try {
      let data = await getPatients();
      
      if (search) {
        const s = search.toLowerCase();
        data = data.filter(p => 
          (p.full_name && p.full_name.toLowerCase().includes(s)) ||
          (p.email && p.email.toLowerCase().includes(s)) ||
          (p.patient_id && p.patient_id.toLowerCase().includes(s)) ||
          (p.patientId && p.patientId.toLowerCase().includes(s))
        );
      }
      if (genderFilter) data = data.filter(p => p.gender === genderFilter);
      if (smokingFilter) data = data.filter(p => p.smoking_status === smokingFilter);
      
      setPatients(data);
    } catch (err) {
      addToast("Failed to load patient records", "error");
    } finally {
      setLoading(false);
    }
  }

  const sortedPatients = [...patients].sort((a, b) => {
    let valA = a[sortField] || "";
    let valB = b[sortField] || "";
    if (typeof valA === "string") valA = valA.toLowerCase();
    if (typeof valB === "string") valB = valB.toLowerCase();

    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  const paginatedPatients = sortedPatients.slice((page - 1) * limit, page * limit);
  const totalPages = Math.ceil(sortedPatients.length / limit) || 1;

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Patient Directory</h2>
          <p className="text-xs text-gray-500">Manage demographic data, clinical inputs, and AI predictions</p>
        </div>
        <button
          onClick={() => navigate("/patients/register")}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Register New Patient</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, email, or Patient ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-700 dark:text-gray-300 focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>

          <select
            value={smokingFilter}
            onChange={(e) => setSmokingFilter(e.target.value)}
            className="px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-700 dark:text-gray-300 focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Smoking Statuses</option>
            <option value="non_smoker">Non Smoker</option>
            <option value="light_smoker">Light Smoker</option>
            <option value="heavy_smoker">Heavy Smoker</option>
          </select>
        </div>
      </div>

      {/* Patient Table */}
      <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-gray-400">Loading patient directory...</div>
        ) : paginatedPatients.length === 0 ? (
          <div className="p-12 text-center text-xs text-gray-400">
            No matching patient records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 bg-gray-50/50 dark:bg-gray-950/50">
                  <th className="py-3 px-4 cursor-pointer" onClick={() => toggleSort("patient_id")}>
                    <div className="flex items-center gap-1">
                      <span>Patient ID</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </div>
                  </th>
                  <th className="py-3 px-4 cursor-pointer" onClick={() => toggleSort("full_name")}>
                    <div className="flex items-center gap-1">
                      <span>Full Name</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </div>
                  </th>
                  <th className="py-3 px-4">Age / Gender</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Systemic Health</th>
                  <th className="py-3 px-4 text-center">Modules</th>
                  <th className="py-3 px-4 text-right">Run AI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
                {paginatedPatients.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {p.patientId || p.patient_id}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-gray-900 dark:text-white">
                      {p.full_name}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500">
                      {p.age} yrs ({p.gender})
                    </td>
                    <td className="py-3.5 px-4 text-gray-500">
                      <div>{p.phone || "N/A"}</div>
                      <div className="text-[10px] text-gray-400">{p.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-gray-800 text-[10px] font-medium text-gray-600 dark:text-gray-300">
                          {p.smoking_status?.replace("_", " ")}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-gray-800 text-[10px] font-medium text-gray-600 dark:text-gray-300">
                          {p.diabetes_status?.replace("_", " ")}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => navigate(`/upload-cbct?patient_id=${p.id}`)}
                          className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-blue-100 text-gray-600 dark:text-gray-300 hover:text-blue-600 transition-colors"
                          title="CBCT Upload"
                        >
                          <UploadCloud className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => navigate(`/clinical-data?patient_id=${p.id}`)}
                          className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-blue-100 text-gray-600 dark:text-gray-300 hover:text-blue-600 transition-colors"
                          title="Clinical Parameters"
                        >
                          <Stethoscope className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => navigate(`/biomarkers?patient_id=${p.id}`)}
                          className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-blue-100 text-gray-600 dark:text-gray-300 hover:text-blue-600 transition-colors"
                          title="Biomarker Profile"
                        >
                          <Activity className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => navigate(`/prediction?patient_id=${p.id}`)}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1 ml-auto shadow-sm transition-all"
                      >
                        <Brain className="w-3.5 h-3.5" />
                        <span>Predict</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-500">
          <span>
            Showing page {page} of {totalPages} ({sortedPatients.length} total patients)
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 disabled:opacity-40 hover:bg-gray-200 dark:hover:bg-gray-700"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page === totalPages}
              onClick={() => setPage(page + 1)}
              className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 disabled:opacity-40 hover:bg-gray-200 dark:hover:bg-gray-700"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
