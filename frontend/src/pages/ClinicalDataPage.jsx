import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { getPatients, addClinicalData } from "../services/firestore";
import { useToast } from "../context/ToastContext";
import { Stethoscope, CheckCircle2, ArrowRight } from "lucide-react";

export default function ClinicalDataPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(searchParams.get("patient_id") || "");

  const [formData, setFormData] = useState({
    pocket_depth: 6.5,
    clinical_attachment_loss: 7.0,
    bleeding_on_probing: true,
    plaque_index: 1.2,
    bone_loss_percentage: 35.0,
    tooth_mobility: 1,
    furcation_involvement: 1,
    tooth_number: "14",
    notes: "3-wall intrabony defect on mesial aspect of #14.",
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
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value === "" ? "" : Number(value) || value,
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
      await addClinicalData(targetPatientId, formData);

      addToast("Clinical parameters saved to database!", "success");
      navigate(`/biomarkers?patient_id=${targetPatientId}`);
    } catch (err) {
      addToast(err.message || "Failed to save clinical data", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Clinical Parameters Entry</h2>
        <p className="text-xs text-gray-500">
          Record probing depth, attachment loss, bleeding on probing, mobility, and defect characteristics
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

        {/* Periodontal Measurements Grid */}
        <div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-blue-600" />
            <span>Periodontal Examination Parameters</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Pocket Depth (mm) *
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="15"
                name="pocket_depth"
                value={formData.pocket_depth}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Clinical Attachment Loss (CAL mm) *
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="15"
                name="clinical_attachment_loss"
                value={formData.clinical_attachment_loss}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Plaque Index (0 - 3 Scale)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="3"
                name="plaque_index"
                value={formData.plaque_index}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Bone Loss Percentage (%)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                max="100"
                name="bone_loss_percentage"
                value={formData.bone_loss_percentage}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Tooth Mobility Grade (0 - 3)
              </label>
              <select
                name="tooth_mobility"
                value={formData.tooth_mobility}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              >
                <option value={0}>Grade 0 (Physiologic)</option>
                <option value={1}>Grade I (&lt;1mm horizontal)</option>
                <option value={2}>Grade II (&gt;1mm horizontal)</option>
                <option value={3}>Grade III (Vertical mobility)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Furcation Involvement Class (0 - 3)
              </label>
              <select
                name="furcation_involvement"
                value={formData.furcation_involvement}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              >
                <option value={0}>Class 0 (No furcation)</option>
                <option value={1}>Class I (Incipient)</option>
                <option value={2}>Class II (Cul-de-sac)</option>
                <option value={3}>Class III (Through-and-through)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Tooth Number (FDI / Universal)
              </label>
              <input
                type="text"
                name="tooth_number"
                value={formData.tooth_number}
                onChange={handleChange}
                placeholder="e.g., #14 or #26"
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center pt-6">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  name="bleeding_on_probing"
                  checked={formData.bleeding_on_probing}
                  onChange={handleChange}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-0"
                />
                <span>Bleeding on Probing (BOP Positive)</span>
              </label>
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Clinical Defect Notes & Morphology
            </label>
            <textarea
              name="notes"
              rows="2"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Record intrabony wall count, defect depth, or papilla height details..."
              className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
            ></textarea>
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
                <span>Save Parameters & Next (Biomarkers)</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
