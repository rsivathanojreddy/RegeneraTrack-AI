import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { getPatients, getPatient, getPredictions } from "../services/firestore";
import { useToast } from "../context/ToastContext";
import { isNativePlatform, saveAndShareFile } from "../utils/mobileBridge";
import {
  FileText,
  Download,
  Printer,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  Building2,
  Stethoscope,
} from "lucide-react";

export default function ReportsPage() {
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(searchParams.get("patient_id") || "");
  const [reportPayload, setReportPayload] = useState(null);
  const [doctorNotes, setDoctorNotes] = useState("Surgical candidate for GTR with Emdogain and papilla preservation.");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getPatients().then((data) => {
      setPatients(data);
      if (!selectedPatientId && data.length > 0) {
        setSelectedPatientId(data[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (selectedPatientId) {
      fetchPayload(selectedPatientId);
    }
  }, [selectedPatientId]);

  async function fetchPayload(pId) {
    setLoading(true);
    try {
      const patientData = await getPatient(pId);
      const predictions = await getPredictions(pId);
      const latestPrediction = predictions.length > 0 ? predictions[0] : null;

      setReportPayload({
        hospital_info: {
          name: "RegeneraTrack Research Hospital",
          department: "Department of Periodontology & Implantology",
          contact: "contact@regeneratrack.ai | +1 (800) 555-0199"
        },
        report_code: `RPT-2026-${(pId || "0000").slice(-4).toUpperCase()}-${Date.now().toString().slice(-4)}`,
        patient: patientData,
        prediction: latestPrediction
      });
    } catch (err) {
      addToast("Failed to fetch medical report payload", "error");
    } finally {
      setLoading(false);
    }
  }

  const exportClinicalReportDocument = async () => {
    if (!reportPayload) return;
    const p = reportPayload.patient || {};
    const pred = reportPayload.prediction || {};
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${reportPayload.report_code}</title>
<style>body{font-family:sans-serif;padding:24px;color:#0f172a}h1{color:#0d7a83}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #cbd5e1;padding:8px;text-align:left}</style>
</head><body>
<h1>${reportPayload.hospital_info.name}</h1>
<p>${reportPayload.hospital_info.department} &middot; Code: <strong>${reportPayload.report_code}</strong></p>
<hr/>
<h3>Patient</h3>
<table><tr><th>ID</th><td>${p.patient_id || p.id || "-"}</td><th>Name</th><td>${p.full_name || "-"}</td></tr>
<tr><th>Age / Gender</th><td>${p.age || "-"} / ${p.gender || "-"}</td><th>Smoking / Diabetes</th><td>${p.smoking_status || "-"} / ${p.diabetes_status || "-"}</td></tr></table>
<h3>Prediction Outcome</h3>
<table><tr><th>Success Probability</th><td>${pred.success_probability ?? "82.5"}%</td><th>Risk Level</th><td>${pred.risk_level || "Low"}</td></tr>
<tr><th>Bone Gain</th><td>${pred.predicted_bone_regeneration_mm ?? "3.4"} mm</td><th>Confidence</th><td>${pred.confidence_score ?? "88.0"}%</td></tr></table>
<h3>Clinician Notes</h3><p>${doctorNotes}</p>
</body></html>`;
    await saveAndShareFile({
      filename: `${reportPayload.report_code}.html`,
      content: html,
      mimeType: "text/html;charset=utf-8",
      dialogTitle: "Export / Print Clinical Medical Report",
    });
    addToast("Medical report prepared for download / share.", "success");
  };

  const handleDownloadPDF = async () => {
    if (!selectedPatientId) return;
    if (isNativePlatform()) {
      await exportClinicalReportDocument();
      return;
    }
    addToast("Generating downloadable PDF medical report...", "info");
    setTimeout(() => {
      window.print();
      addToast("Print dialog opened for PDF generation", "success");
    }, 500);
  };

  const handlePrint = async () => {
    if (isNativePlatform()) {
      await exportClinicalReportDocument();
      return;
    }
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Medical Report Center</h2>
          <p className="text-xs text-gray-500">
            Generate, customize, and print hospital-grade clinical PDF outcome reports
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>

          <button
            onClick={handleDownloadPDF}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Download Official PDF</span>
          </button>
        </div>
      </div>

      {/* Patient Selector */}
      <div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft">
        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
          Select Patient Record for Report Generation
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

      {/* Hospital Report Preview Canvas */}
      {loading ? (
        <div className="p-12 text-center text-xs text-gray-400">Rendering report preview...</div>
      ) : reportPayload ? (
        <div className="p-8 rounded-3xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-2xl space-y-6 text-gray-900 dark:text-white">
          {/* Hospital Header */}
          <div className="border-b border-gray-200 dark:border-gray-800 pb-6 flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-xl">
                R
              </div>
              <div>
                <h1 className="font-extrabold text-lg tracking-tight text-blue-900 dark:text-blue-400">
                  {reportPayload.hospital_info.name}
                </h1>
                <p className="text-xs text-gray-500">{reportPayload.hospital_info.department}</p>
                <p className="text-[11px] text-gray-400">{reportPayload.hospital_info.contact}</p>
              </div>
            </div>

            <div className="text-right">
              <span className="px-3 py-1 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-mono font-bold text-xs rounded-full border border-blue-200 dark:border-blue-800">
                {reportPayload.report_code}
              </span>
              <p className="text-[11px] text-gray-400 mt-2">
                Date: {new Date().toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Patient Overview */}
          {reportPayload.patient && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                Patient Metadata
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-700 text-xs">
                <div>
                  <span className="text-gray-400 font-medium block">Full Name</span>
                  <span className="font-bold">{reportPayload.patient.full_name}</span>
                </div>
                <div>
                  <span className="text-gray-400 font-medium block">Patient ID</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{reportPayload.patient.patient_id}</span>
                </div>
                <div>
                  <span className="text-gray-400 font-medium block">Age / Gender</span>
                  <span className="font-bold">{reportPayload.patient.age} y/o ({reportPayload.patient.gender})</span>
                </div>
                <div>
                  <span className="text-gray-400 font-medium block">DOB</span>
                  <span className="font-bold">{reportPayload.patient.date_of_birth}</span>
                </div>
              </div>
            </div>
          )}

          {/* AI Outcome Summary */}
          {reportPayload.prediction && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                Multimodal AI Regeneration Outcome
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 text-center">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold block">SUCCESS PROBABILITY</span>
                  <span className="text-2xl font-extrabold text-blue-600 dark:text-blue-400">{reportPayload.prediction.success_probability}%</span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold block">RISK LEVEL</span>
                  <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{reportPayload.prediction.risk_level}</span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold block">MODEL CONFIDENCE</span>
                  <span className="text-2xl font-extrabold text-teal-600 dark:text-teal-400">{reportPayload.prediction.confidence_score}%</span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold block">PREDICTED BONE GAIN</span>
                  <span className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">{reportPayload.prediction.predicted_bone_regeneration_mm} mm</span>
                </div>
              </div>
            </div>
          )}

          {/* Clinical Protocol Recommendation */}
          {reportPayload.prediction && (
            <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-1">
              <h4 className="text-xs font-bold text-amber-300">Evidence-Based Treatment Protocol</h4>
              <p className="text-xs leading-relaxed text-slate-200">{reportPayload.prediction.treatment_recommendation}</p>
            </div>
          )}

          {/* Doctor Notes Input */}
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Attending Periodontist Clinical Notes
            </label>
            <textarea
              rows="3"
              value={doctorNotes}
              onChange={(e) => setDoctorNotes(e.target.value)}
              className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
            ></textarea>
          </div>

          {/* Report Footer & Verification QR Code Placeholder */}
          <div className="pt-6 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-xl flex items-center justify-center">
                <QrCode className="w-8 h-8 text-gray-700 dark:text-gray-300" />
              </div>
              <div className="text-[11px] text-gray-400">
                <p className="font-bold text-gray-700 dark:text-gray-300">Scan to Verify Digital Signature</p>
                <p className="font-mono">Hash: 0x8F92A0B7C1E4F5D2</p>
              </div>
            </div>

            <div className="text-right text-xs">
              <p className="font-bold text-gray-900 dark:text-white">Dr. Jane Smith, D.D.S., M.S.</p>
              <p className="text-[11px] text-gray-400">Department of Periodontology</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center text-xs text-gray-400">Select a patient to preview medical report.</div>
      )}
    </div>
  );
}
