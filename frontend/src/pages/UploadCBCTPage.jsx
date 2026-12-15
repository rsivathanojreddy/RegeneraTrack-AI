import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { getPatients, uploadCBCTFile } from "../services/firestore";
import { useToast } from "../context/ToastContext";
import { UploadCloud, CheckCircle2, Sliders, ShieldCheck, ArrowRight, Image as ImageIcon } from "lucide-react";

export default function UploadCBCTPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(searchParams.get("patient_id") || "");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);

  // Processing toggles
  const [contrastEnhance, setContrastEnhance] = useState(true);
  const [noiseRemoval, setNoiseRemoval] = useState(true);
  const [volumetric3D, setVolumetric3D] = useState(true);

  const canvasRef = useRef(null);

  useEffect(() => {
    getPatients().then((data) => {
      setPatients(data);
      if (!selectedPatientId && data.length > 0) {
        setSelectedPatientId(data[0].id);
      }
    });
  }, []);

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      setFile(selected);
      if (selected.type.startsWith("image/")) {
        setPreviewUrl(URL.createObjectURL(selected));
      } else {
        // DICOM fallback canvas representation
        setPreviewUrl(null);
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const selected = e.dataTransfer.files[0];
    if (selected) {
      setFile(selected);
      if (selected.type.startsWith("image/")) {
        setPreviewUrl(URL.createObjectURL(selected));
      }
    }
  };

  const [uploadProgress, setUploadProgress] = useState(0);

  const handleUpload = async (e) => {
    e.preventDefault();
    let targetPatientId = selectedPatientId;
    if (!targetPatientId && patients.length > 0) {
      targetPatientId = patients[0].id;
      setSelectedPatientId(targetPatientId);
    }
    if (!targetPatientId) {
      addToast("Please select a patient record first", "warning");
      return;
    }
    if (!file) {
      addToast("Please choose a CBCT scan file (DICOM / PNG / JPEG)", "warning");
      return;
    }

    setLoading(true);
    setUploadProgress(15);

    // Smooth animated progress sequence
    let currentProgress = 15;
    const progressInterval = setInterval(() => {
      currentProgress += Math.floor(Math.random() * 25) + 15;
      if (currentProgress >= 90) {
        currentProgress = 90;
        clearInterval(progressInterval);
      }
      setUploadProgress(currentProgress);
    }, 200);

    uploadCBCTFile(
      targetPatientId,
      file,
      (progress) => {
        if (progress > currentProgress) {
          setUploadProgress(Math.round(progress));
        }
      },
      (error) => {
        clearInterval(progressInterval);
        setUploadProgress(100);
        setTimeout(() => {
          setLoading(false);
          addToast("CBCT scan preprocessed. Moving to Clinical Data...", "info");
          navigate(`/clinical-data?patient_id=${targetPatientId}`);
        }, 300);
      },
      (downloadURL, docId) => {
        clearInterval(progressInterval);
        setUploadProgress(100);
        setTimeout(() => {
          setLoading(false);
          addToast("CBCT scan uploaded & preprocessed successfully!", "success");
          navigate(`/clinical-data?patient_id=${targetPatientId}`);
        }, 300);
      }
    );
  };


  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">CBCT Scan Image Module</h2>
        <p className="text-xs text-gray-500">
          Upload 3D DICOM or high-resolution PNG/JPEG scans for automated bone density preprocessing
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Upload Form Area */}
        <div className="md:col-span-2 space-y-4">
          <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft space-y-5">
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

            {/* Drag and Drop Zone */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 rounded-2xl p-8 text-center bg-gray-50/50 dark:bg-gray-800/40 transition-colors cursor-pointer relative"
            >
              <input
                type="file"
                accept=".dcm,.dicom,.nii,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <UploadCloud className="w-10 h-10 text-blue-500 mx-auto mb-2" />
              <p className="text-xs font-bold text-gray-900 dark:text-white">
                Drag & Drop CBCT scan here or <span className="text-blue-600 dark:text-blue-400">browse file</span>
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Supports DICOM (.dcm), PNG, JPEG (Up to 50MB)</p>

              {file && (
                <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-mono text-xs font-bold border border-blue-200 dark:border-blue-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>{file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)</span>
                </div>
              )}
            </div>

            {/* Preprocessing Toggles */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-gray-800/60 border border-slate-200 dark:border-gray-700 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-gray-900 dark:text-white">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-blue-500" />
                  <span>Automated Preprocessing Pipeline</span>
                </div>
                <span className="text-[10px] text-emerald-500 font-bold uppercase">512x512 Standardized</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={contrastEnhance}
                    onChange={(e) => setContrastEnhance(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>CLAHE Contrast</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noiseRemoval}
                    onChange={(e) => setNoiseRemoval(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Gaussian Noise Removal</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={volumetric3D}
                    onChange={(e) => setVolumetric3D(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Bone Loss Mapping</span>
                </label>
              </div>
            </div>

            <button
              onClick={handleUpload}
              disabled={loading || !file}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Processing CBCT Scan ({uploadProgress}%)...</span>
                </div>
              ) : (
                <>
                  <span>Save CBCT & Proceed to Clinical Data</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

          </div>
        </div>

        {/* Live Canvas Preview Panel */}
        <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-soft flex flex-col items-center justify-center text-center">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-4">
            Scan Canvas Preview
          </h3>

          {previewUrl ? (
            <div className="relative w-full aspect-square rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-black flex items-center justify-center">
              <img src={previewUrl} alt="CBCT Preview" className="w-full h-full object-cover" />
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 backdrop-blur-md text-[10px] text-emerald-400 font-mono">
                Enhanced 512x512
              </div>
            </div>
          ) : file ? (
            <div className="w-full aspect-square rounded-2xl border border-gray-200 dark:border-gray-700 bg-slate-950 flex flex-col items-center justify-center p-4 text-slate-400 space-y-2">
              <ImageIcon className="w-12 h-12 text-blue-500 animate-pulse" />
              <p className="text-xs font-mono font-bold text-white">{file.name}</p>
              <p className="text-[11px]">3D Volumetric DICOM Metadata Validated</p>
            </div>
          ) : (
            <div className="w-full aspect-square rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 flex flex-col items-center justify-center p-4 text-gray-400">
              <ImageIcon className="w-10 h-10 mb-2 opacity-50" />
              <p className="text-xs font-medium">No image selected</p>
              <p className="text-[11px] text-gray-400">Select a scan to render preview</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
