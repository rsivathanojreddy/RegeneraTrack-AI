import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getDashboardStats, getPatients } from "../services/firestore";
import {
  Users,
  Brain,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  Activity,
  UploadCloud,
  FileText,
  ShieldCheck,
  Plus,
} from "lucide-react";

export default function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [recentPatients, setRecentPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const [statsData, patientsData] = await Promise.all([
          getDashboardStats(),
          getPatients(),
        ]);
        setStats(statsData);
        setRecentPatients(patientsData.slice(0, 5));
      } catch (err) {
        console.error("Error loading dashboard data", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Banner / AI Model Status */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-800 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 backdrop-blur-2xl skew-x-12 pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold mb-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>RegeneraTrack Hybrid Fusion Engine v2.5 Active</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Periodontal Regeneration AI Predictor</h2>
            <p className="text-xs text-blue-100 mt-1 max-w-xl">
              Multimodal AI pipeline fusing 3D CBCT volumetric scans, clinical probing depth metrics, and inflammatory biomarker assays for pre-surgical outcome forecasting.
            </p>
          </div>
          <button
            onClick={() => navigate("/prediction")}
            className="px-5 py-2.5 bg-white text-blue-700 hover:bg-blue-50 font-bold rounded-2xl text-xs shadow-lg flex items-center gap-2 transition-all shrink-0"
          >
            <Brain className="w-4 h-4" />
            <span>Launch Prediction Pipeline</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Total Patients
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-3">
            {stats?.totalPatients || 0}
          </p>
          <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
            <span className="text-emerald-500 font-bold">Live DB Sync</span> registered records
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Avg Success Rate
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-3">
            {stats?.successRate ? `${stats.successRate}%` : "0%"}
          </p>
          <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
            <span className="text-emerald-500 font-bold">+4.1%</span> vs historical baselines
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              Total Predictions
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Brain className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-3">
            {stats?.totalPredictions || 0}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">Generated multimodal forecasts</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
              High Risk Alert Cases
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 mt-3">
            {stats?.unfavorablePredictions || 0}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">Requires pre-surgical host modulation</p>
        </div>
      </div>

      {/* Quick Workflow Action Shortcuts */}
      <div className="p-6 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4">
          Guided Clinical Workflow Steps
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <button
            onClick={() => navigate("/patients/register")}
            className="p-4 rounded-xl bg-slate-50 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-gray-700 text-left transition-all group"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center mb-3 font-bold text-xs">
              1
            </div>
            <h4 className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
              Register Patient
            </h4>
            <p className="text-[11px] text-gray-500 mt-1">Demographics & systemic risk factors</p>
          </button>

          <button
            onClick={() => navigate("/upload-cbct")}
            className="p-4 rounded-xl bg-slate-50 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-gray-700 text-left transition-all group"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center mb-3 font-bold text-xs">
              2
            </div>
            <h4 className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
              CBCT Scan Upload
            </h4>
            <p className="text-[11px] text-gray-500 mt-1">DICOM / 3D volumetric images</p>
          </button>

          <button
            onClick={() => navigate("/clinical-data")}
            className="p-4 rounded-xl bg-slate-50 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-gray-700 text-left transition-all group"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center mb-3 font-bold text-xs">
              3
            </div>
            <h4 className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
              Clinical & Biomarkers
            </h4>
            <p className="text-[11px] text-gray-500 mt-1">Probing depth, CAL, IL-6, MMP-8</p>
          </button>

          <button
            onClick={() => navigate("/prediction")}
            className="p-4 rounded-xl bg-slate-50 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-gray-700 text-left transition-all group"
          >
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center mb-3 font-bold text-xs">
              4
            </div>
            <h4 className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400">
              Run AI & Report
            </h4>
            <p className="text-[11px] text-gray-500 mt-1">SHAP XAI breakdown & PDF report</p>
          </button>
        </div>
      </div>

      {/* Recent Patients Table */}
      <div className="p-6 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Recent Patients Directory</h3>
            <p className="text-xs text-gray-500">Active patients registered in database</p>
          </div>
          <button
            onClick={() => navigate("/patients")}
            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
          >
            <span>View All Patients</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentPatients.length === 0 ? (
          <div className="text-center py-8 text-xs text-gray-400">
            No patient records available yet. Click "Register Patient" to add a new record.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                  <th className="py-3 px-4">Patient ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Age / Gender</th>
                  <th className="py-3 px-4">Smoking</th>
                  <th className="py-3 px-4">Diabetes</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
                {recentPatients.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {p.patientId || p.patient_id}
                    </td>
                    <td className="py-3 px-4 font-medium text-gray-900 dark:text-white">
                      {p.full_name}
                    </td>
                    <td className="py-3 px-4 text-gray-500">
                      {p.age} y/o ({p.gender})
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                        {p.smoking_status?.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                        {p.diabetes_status?.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => navigate(`/prediction?patient_id=${p.id}`)}
                        className="px-3 py-1 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 hover:bg-blue-100 font-semibold rounded-lg text-xs transition-colors"
                      >
                        Predict
                      </button>
                    </td>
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
