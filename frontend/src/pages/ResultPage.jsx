import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useToast } from "../context/ToastContext";
import RiskMeter from "../components/RiskMeter";
import ShapChart from "../components/ShapChart";
import {
  Brain,
  ShieldCheck,
  FileText,
  Download,
  ArrowLeft,
  Sparkles,
  Award,
  Bone,
  HeartPulse,
} from "lucide-react";

export default function ResultPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const predictionId = searchParams.get("id");
  const [prediction, setPrediction] = useState(null);
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadResult() {
      if (!predictionId) {
        setLoading(false);
        return;
      }
      try {
        const predRes = await api.get(`/predictions/result/${predictionId}`);
        setPrediction(predRes.data);

        const patientRes = await api.get(`/patients/${predRes.data.patient_id}`);
        setPatient(patientRes.data);
      } catch (err) {
        addToast("Failed to load prediction details", "error");
      } finally {
        setLoading(false);
      }
    }
    loadResult();
  }, [predictionId]);

  const handleDownloadPDF = async () => {
    if (!patient) return;
    try {
      addToast("Generating hospital PDF report...", "info");
      const res = await api.get(`/reports/pdf/${patient.id}`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `RegeneraTrack_Report_${patient.patient_id}.pdf`);
      document.body.appendChild(link);
      link.click();
      addToast("Medical PDF report downloaded successfully!", "success");
    } catch (err) {
      addToast("Failed to download PDF report", "error");
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-gray-400">Compiling AI Prediction Results...</div>;
  }

  if (!prediction) {
    return (
      <div className="p-12 text-center text-xs text-gray-400 space-y-3">
        <p>No prediction result found for ID #{predictionId}.</p>
        <button
          onClick={() => navigate("/prediction")}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold"
        >
          Run New AI Prediction
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => navigate("/prediction")}
            className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 font-semibold mb-1 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Prediction Engine</span>
          </button>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <span>Periodontal Regeneration Outcome Results</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-mono font-bold">
              {prediction.model_badge}
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(`/reports?patient_id=${prediction.patient_id}`)}
            className="px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
          >
            <FileText className="w-4 h-4 text-blue-500" />
            <span>Report Hub</span>
          </button>

          <button
            onClick={handleDownloadPDF}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Download Medical PDF</span>
          </button>
        </div>
      </div>

      {/* Patient Header Badge */}
      {patient && (
        <div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">
              PT
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-sm">{patient.full_name}</h3>
              <p className="text-gray-500 font-mono text-[11px]">{patient.patient_id} • {patient.age} y/o ({patient.gender})</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div>
              <span className="text-[10px] text-gray-400 font-bold block">SMOKING</span>
              <span className="font-semibold text-gray-700 dark:text-gray-300">{patient.smoking_status?.replace("_", " ")}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 font-bold block">DIABETES</span>
              <span className="font-semibold text-gray-700 dark:text-gray-300">{patient.diabetes_status?.replace("_", " ")}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Probability Gauge Card */}
        <div className="p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            Regeneration Success
          </span>
          <div className="my-2 relative inline-flex items-center justify-center">
            <p className="text-4xl font-extrabold text-blue-600 dark:text-blue-400">
              {prediction.success_probability}%
            </p>
          </div>
          <p className="text-[11px] text-emerald-500 font-bold flex items-center justify-center gap-1">
            <Award className="w-3.5 h-3.5" />
            <span>High Probability Forecast</span>
          </p>
        </div>

        {/* Confidence Score */}
        <div className="p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            AI Confidence Score
          </span>
          <div className="my-2">
            <p className="text-4xl font-extrabold text-teal-600 dark:text-teal-400">
              {prediction.confidence_score}%
            </p>
          </div>
          <p className="text-[11px] text-gray-500">Multimodal Fusion Certainty</p>
        </div>

        {/* Predicted Bone Gain */}
        <div className="p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            Predicted Bone Gain
          </span>
          <div className="my-2 flex items-center justify-center gap-1">
            <Bone className="w-6 h-6 text-indigo-500" />
            <p className="text-3xl font-extrabold text-gray-900 dark:text-white">
              {prediction.predicted_bone_regeneration_mm}
            </p>
            <span className="text-xs font-bold text-gray-400">mm</span>
          </div>
          <p className="text-[11px] text-gray-500">Volumetric Fill Estimate</p>
        </div>

        {/* Healing Score */}
        <div className="p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            Healing Index
          </span>
          <div className="my-2 flex items-center justify-center gap-1">
            <HeartPulse className="w-6 h-6 text-rose-500" />
            <p className="text-3xl font-extrabold text-gray-900 dark:text-white">
              {prediction.healing_score}
            </p>
            <span className="text-xs font-bold text-gray-400">/100</span>
          </div>
          <p className="text-[11px] text-gray-500">Soft & Hard Tissue Healing</p>
        </div>
      </div>

      {/* Risk Meter Component */}
      <RiskMeter riskLevel={prediction.risk_level} successProbability={prediction.success_probability} />

      {/* SHAP Explainable AI Breakdown */}
      <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
        <ShapChart contributions={prediction.feature_contributions_json} />
      </div>

      {/* Clinical Treatment Protocol */}
      <div className="p-6 rounded-3xl bg-blue-900 text-white shadow-xl space-y-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-300" />
          <h3 className="font-bold text-sm">Evidence-Based Clinical Treatment Protocol Recommendation</h3>
        </div>
        <p className="text-xs leading-relaxed text-blue-100">{prediction.treatment_recommendation}</p>
      </div>
    </div>
  );
}
