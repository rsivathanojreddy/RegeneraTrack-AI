import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getPatients, getPredictions } from "../services/firestore";
import { useToast } from "../context/ToastContext";
import { History, Search, Brain, FileText, Calendar, ArrowRight } from "lucide-react";

export default function HistoryPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getPatients().then((data) => {
      setPatients(data);
      if (data.length > 0) {
        setSelectedPatientId(data[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (selectedPatientId) {
      fetchHistory(selectedPatientId);
    }
  }, [selectedPatientId]);

  async function fetchHistory(pId) {
    setLoading(true);
    try {
      const data = await getPredictions(pId);
      setPredictions(data);
    } catch (err) {
      addToast("Failed to fetch prediction history", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Prediction History & Timeline</h2>
        <p className="text-xs text-gray-500">
          Review historical AI evaluations, longitudinal bone gain predictions, and historical recommendations
        </p>
      </div>

      {/* Patient Selector */}
      <div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
          Select Patient Timeline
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

      {/* History Timeline */}
      <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft space-y-6">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <History className="w-4 h-4 text-blue-600" />
          <span>Longitudinal Prediction Timeline</span>
        </h3>

        {loading ? (
          <div className="p-8 text-center text-xs text-gray-400">Loading timeline...</div>
        ) : predictions.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            No prediction runs recorded yet for this patient.
          </div>
        ) : (
          <div className="relative border-l-2 border-blue-200 dark:border-blue-900 ml-4 pl-6 space-y-6">
            {predictions.map((pred) => (
              <div key={pred.id} className="relative group">
                {/* Bullet Node */}
                <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-blue-600 border-2 border-white dark:border-gray-900 shadow-sm"></div>

                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-gray-900 dark:text-white">
                      <Calendar className="w-3.5 h-3.5 text-blue-500" />
                      <span>{pred.createdAt ? new Date(pred.createdAt?.toDate ? pred.createdAt.toDate() : pred.createdAt).toLocaleString() : "Just now"}</span>
                    </div>

                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                      {pred.risk_level} Risk
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] text-gray-400 font-bold block">SUCCESS PROBABILITY</span>
                      <span className="text-lg font-extrabold text-blue-600 dark:text-blue-400">{pred.success_probability}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-bold block">CONFIDENCE</span>
                      <span className="text-lg font-extrabold text-teal-600 dark:text-teal-400">{pred.confidence_score}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-bold block">BONE GAIN</span>
                      <span className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">{pred.predicted_bone_regeneration_mm} mm</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-bold block">HEALING INDEX</span>
                      <span className="text-lg font-extrabold text-gray-900 dark:text-white">{pred.healing_score} / 100</span>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      onClick={() => navigate(`/result?id=${pred.id}`)}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 transition-all"
                    >
                      <span>View Outcome Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
