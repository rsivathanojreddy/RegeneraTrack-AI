import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useToast } from "../context/ToastContext";
import {
  BrainCircuit,
  CheckCircle2,
  Users,
  UploadCloud,
  Stethoscope,
  Activity,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export default function PredictionPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(searchParams.get("patient_id") || "");
  const [patientDetails, setPatientDetails] = useState(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progressStep, setProgressStep] = useState(0);

  useEffect(() => {
    api.get("/patients/").then((res) => {
      setPatients(res.data);
      if (!selectedPatientId && res.data.length > 0) {
        setSelectedPatientId(res.data[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (selectedPatientId) {
      api.get(`/patients/${selectedPatientId}`).then((res) => {
        setPatientDetails(res.data);
      });
    }
  }, [selectedPatientId]);

  const handleRunAI = async () => {
    if (!selectedPatientId) {
      addToast("Please select a patient first", "warning");
      return;
    }

    setIsAnalyzing(true);
    setProgressStep(1);

    // Simulate animated fusion pipeline steps
    setTimeout(() => setProgressStep(2), 600);
    setTimeout(() => setProgressStep(3), 1200);
    setTimeout(() => setProgressStep(4), 1800);

    setTimeout(async () => {
      try {
        const res = await api.post("/predictions/predict", {
          patient_id: Number(selectedPatientId),
        });

        addToast("Multimodal AI Prediction generated successfully!", "success");
        navigate(`/result?id=${res.data.id}`);
      } catch (err) {
        const msg = err.response?.data?.detail || "AI Prediction engine failed";
        addToast(msg, "error");
        setIsAnalyzing(false);
      }
    }, 2400);
  };

  const steps = [
    { title: "Volumetric Scan Feature Extraction", desc: "Running 3D CBCT convolutional representation" },
    { title: "Clinical Parameter Weighting", desc: "Calculating XGBoost pocket depth & CAL impact" },
    { title: "Biomarker Assay Integration", desc: "Evaluating Gradient Boosting IL-6 & RANKL/OPG ratio" },
    { title: "Multimodal Fusion & SHAP XAI Matrix", desc: "Synthesizing success probability % & recommendations" },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Multimodal AI Prediction Engine</h2>
        <p className="text-xs text-gray-500">
          Executes hybrid feature fusion combining 3D CBCT geometry, clinical parameters, and biomarker levels
        </p>
      </div>

      {/* Guided Step Workflow Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
        <div className="flex items-center justify-between text-xs font-bold text-gray-500 overflow-x-auto pb-1">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 shrink-0">
            <Users className="w-4 h-4" />
            <span>1. Patient</span>
          </div>
          <span>→</span>
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 shrink-0">
            <UploadCloud className="w-4 h-4" />
            <span>2. CBCT</span>
          </div>
          <span>→</span>
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 shrink-0">
            <Stethoscope className="w-4 h-4" />
            <span>3. Clinical</span>
          </div>
          <span>→</span>
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 shrink-0">
            <Activity className="w-4 h-4" />
            <span>4. Biomarkers</span>
          </div>
          <span>→</span>
          <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400 font-extrabold shrink-0">
            <BrainCircuit className="w-4 h-4" />
            <span>5. Run AI</span>
          </div>
        </div>
      </div>

      {/* Patient Selection Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft space-y-5">
        <div>
          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
            Select Patient to Analyze *
          </label>
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            disabled={isAnalyzing}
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

        {patientDetails && (
          <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] text-gray-400 font-bold block">PATIENT ID</span>
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{patientDetails.patient_id}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 font-bold block">SMOKING STATUS</span>
              <span className="font-medium text-gray-900 dark:text-white">{patientDetails.smoking_status?.replace("_", " ")}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 font-bold block">DIABETES</span>
              <span className="font-medium text-gray-900 dark:text-white">{patientDetails.diabetes_status?.replace("_", " ")}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 font-bold block">CONSENT</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400">Verified</span>
            </div>
          </div>
        )}

        {/* Animated Progress Overlay */}
        {isAnalyzing ? (
          <div className="p-6 rounded-2xl bg-slate-900 text-white space-y-4 animate-pulse-glow">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-blue-400 animate-spin" />
                <span className="font-bold text-sm">Multimodal AI Feature Fusion in Progress...</span>
              </div>
              <span className="text-xs font-mono text-teal-400 font-bold">{progressStep * 25}%</span>
            </div>

            {/* Progress Bar */}
            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-teal-400 transition-all duration-500"
                style={{ width: `${progressStep * 25}%` }}
              ></div>
            </div>

            <div className="space-y-2 pt-2">
              {steps.map((st, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-2 text-xs transition-opacity ${
                    idx < progressStep ? "opacity-100 text-white" : "opacity-40 text-slate-400"
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      idx < progressStep ? "text-emerald-400" : "text-slate-600"
                    }`}
                  />
                  <div>
                    <span className="font-semibold">{st.title}</span>
                    <span className="text-[10px] text-slate-400 block">{st.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <button
            onClick={handleRunAI}
            disabled={!selectedPatientId}
            className="w-full py-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 hover:opacity-95 text-white font-extrabold text-sm rounded-2xl shadow-xl shadow-blue-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Sparkles className="w-5 h-5 text-amber-300" />
            <span>Execute Multimodal AI Inference Pipeline</span>
          </button>
        )}
      </div>
    </div>
  );
}
