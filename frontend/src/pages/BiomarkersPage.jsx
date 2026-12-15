import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { getPatients, addBiomarkers } from "../services/firestore";
import { useToast } from "../context/ToastContext";
import { Activity, ArrowRight, Info } from "lucide-react";

export default function BiomarkersPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(searchParams.get("patient_id") || "");

  const [formData, setFormData] = useState({
    il_6: 4.5,
    il_1beta: 14.2,
    tnf_alpha: 7.8,
    mmp_8: 95.0,
    crp: 2.1,
    vitamin_d: 32.5,
    hba1c: 5.6,
    opg: 180.0,
    rankl: 32.0,
    notes: "Low active breakdown markers; favorable osteogenic ratio.",
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getPatients().then((data) => {
      setPatients(data);
      if (!selectedPatientId && data.length > 0) {
        setSelectedPatientId(data[0].id);
      }
    });
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value === "" ? "" : Number(value) || value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let targetPatientId = selectedPatientId;
    if (!targetPatientId && patients.length > 0) {
      targetPatientId = patients[0].id;
      setSelectedPatientId(targetPatientId);
    }
    if (!targetPatientId) {
      addToast("Please select a patient first", "warning");
      return;
    }

    setLoading(true);
    try {
      await addBiomarkers(targetPatientId, formData);

      addToast("Biomarker profile recorded in database!", "success");
      navigate(`/prediction?patient_id=${targetPatientId}`);
    } catch (err) {
      addToast(err.message || "Failed to save biomarker data", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Biomarker Laboratory Profile</h2>
        <p className="text-xs text-gray-500">
          Enter inflammatory cytokine concentrations & bone turnover markers for Gradient Boosting evaluation
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft space-y-6">
        <div>
          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
            Select Patient Record *
          </label>
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
          >
            <option value="">-- Choose Patient --</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.patient_id} – {p.full_name} ({p.age} y/o {p.gender})
              </option>
            ))}
          </select>
        </div>

        {/* Biomarkers Fields */}
        <div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-teal-500" />
            <span>Cytokine & Osteogenic Assays</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">IL-6 (pg/mL)</label>
                <span className="text-[10px] text-gray-400">&lt;5.0 Normal</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="il_6"
                value={formData.il_6}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">IL-1β (pg/mL)</label>
                <span className="text-[10px] text-gray-400">&lt;15.0 Normal</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="il_1beta"
                value={formData.il_1beta}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">TNF-α (pg/mL)</label>
                <span className="text-[10px] text-gray-400">&lt;8.0 Normal</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="tnf_alpha"
                value={formData.tnf_alpha}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">MMP-8 (ng/mL)</label>
                <span className="text-[10px] text-gray-400">&lt;100 Normal</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="mmp_8"
                value={formData.mmp_8}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">CRP (mg/L)</label>
                <span className="text-[10px] text-gray-400">&lt;3.0 Normal</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="crp"
                value={formData.crp}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Vitamin D (ng/mL)</label>
                <span className="text-[10px] text-emerald-500">&gt;30 Optimal</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="vitamin_d"
                value={formData.vitamin_d}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">HbA1c (%)</label>
                <span className="text-[10px] text-gray-400">&lt;5.7 Normal</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="hba1c"
                value={formData.hba1c}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">OPG (pg/mL)</label>
                <span className="text-[10px] text-gray-400">Protective</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="opg"
                value={formData.opg}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">RANKL (pg/mL)</label>
                <span className="text-[10px] text-gray-400">Resorption</span>
              </div>
              <input
                type="number"
                step="0.1"
                name="rankl"
                value={formData.rankl}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/20 flex items-center gap-2 transition-all"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <span>Save Biomarkers & Run AI Engine</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
