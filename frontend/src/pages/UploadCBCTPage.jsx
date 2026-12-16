import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CLINICAL_DEMO_CASES } from "../data/demoCases";
import { uploadCBCTFile } from "../services/firestore";
import { useToast } from "../context/ToastContext";

export default function UploadCBCTPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const pid = searchParams.get("patient_id") || "RT-24817";
  const currentCase =
    CLINICAL_DEMO_CASES.find((c) => c.id === pid) || CLINICAL_DEMO_CASES[0];

  const [activeView, setActiveView] = useState("Coronal");
  const [aiOverlay, setAiOverlay] = useState(true);
  const [showMeasure, setShowMeasure] = useState(true);
  const [windowMode, setWindowMode] = useState(false);
  const [sliceNum, setSliceNum] = useState(214);
  const [depthOverride, setDepthOverride] = useState(String(currentCase.cbct.depth));

  const handleUploadNewScan = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadCBCTFile(
      currentCase.id,
      file,
      () => {},
      () => addToast("Scan stored locally for analysis", "success"),
      () => addToast(`Uploaded ${file.name} and updated segmentation overlay`, "success")
    );
  };

  const handleAcceptAndPredict = () => {
    localStorage.setItem(
      "cbct_clinician_override",
      JSON.stringify({
        patientId: currentCase.id,
        depthMm: Number(depthOverride) || currentCase.cbct.depth,
        loggedAt: new Date().toISOString(),
      })
    );
    addToast(`Defect depth (${depthOverride} mm) logged for calibrated prediction`, "success");
    navigate(`/prediction?patient_id=${currentCase.id}`);
  };

  return (
    <div className="space-y-6">
      {/* Header Row (PDF Page 5) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
            CBCT defect analysis
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            {currentCase.full_name} &middot; {currentCase.id} &middot; tooth {currentCase.site}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`/patients/register?patient_id=${currentCase.id}`)}
            className="px-4 py-2 bg-white dark:bg-[#132234] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-[13px] font-semibold rounded-lg transition-colors"
          >
            Back to intake
          </button>
          <button
            type="button"
            onClick={handleAcceptAndPredict}
            className="px-4 py-2 bg-[#0D7A83] hover:bg-[#0A636B] text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors"
          >
            Continue to prediction
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Columns: Dark DICOM Viewer Workstation */}
        <div className="xl:col-span-8 space-y-2.5">
          <div className="bg-[#0B1117] border border-slate-800 rounded-2xl p-4 text-slate-200 shadow-lg">
            {/* Viewer Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold">
                {["Coronal", "Sagittal", "Axial"].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setActiveView(mode)}
                    className={`px-3 py-1 rounded-md transition-colors ${
                      activeView === mode
                        ? "bg-[#0D7A83] text-white"
                        : "bg-[#15202B] text-slate-300 hover:bg-[#1C2A38]"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
                <span className="mx-1 text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => setAiOverlay(!aiOverlay)}
                  className={`px-3 py-1 rounded-md transition-colors ${
                    aiOverlay ? "bg-[#0D7A83] text-white" : "bg-[#15202B] text-slate-300"
                  }`}
                >
                  AI overlay
                </button>
                <button
                  type="button"
                  onClick={() => setShowMeasure(!showMeasure)}
                  className={`px-3 py-1 rounded-md transition-colors ${
                    showMeasure ? "bg-[#0D7A83] text-white" : "bg-[#15202B] text-slate-300"
                  }`}
                >
                  Measure
                </button>
                <button
                  type="button"
                  onClick={() => setWindowMode(!windowMode)}
                  className={`px-3 py-1 rounded-md transition-colors ${
                    windowMode ? "bg-[#0D7A83] text-white" : "bg-[#15202B] text-slate-300"
                  }`}
                >
                  Window
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[11.5px] text-slate-400 tabular-nums">
                  Slice {sliceNum} of 412 &middot; 0.15 mm
                </span>
                <label className="text-[11px] px-2.5 py-1 rounded bg-[#15202B] hover:bg-[#1E2E3E] text-slate-300 cursor-pointer">
                  Load scan
                  <input
                    type="file"
                    accept=".dcm,.dicom,.png,.jpg,.jpeg"
                    onChange={handleUploadNewScan}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Anatomical DICOM Viewport */}
            <div
              className={`relative rounded-xl border border-slate-800/80 overflow-hidden ${
                windowMode ? "bg-[#05080C]" : "bg-[#0E141B]"
              }`}
            >
              <svg viewBox="0 0 820 420" className="w-full h-auto block select-none">
                <defs>
                  <pattern id="dicomGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                    <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="820" height="420" fill="url(#dicomGrid)" />

                {/* Orientation labels */}
                <text x="20" y="28" fill="#64748B" fontSize="13" fontWeight="600">R</text>
                <text x="790" y="28" fill="#64748B" fontSize="13" fontWeight="600">L</text>

                {activeView === "Coronal" && (
                  <g>
                    {/* Alveolar crest and cortical bone */}
                    <path
                      d="M 35 280 C 120 265, 220 265, 290 278 C 310 340, 355 340, 380 268 C 460 255, 590 258, 730 278 L 730 410 L 35 410 Z"
                      fill="#4B5563"
                      opacity="0.72"
                    />
                    <path
                      d="M 35 335 C 210 315, 510 312, 700 335 L 700 410 L 35 410 Z"
                      fill="#6B7280"
                      opacity="0.5"
                    />

                    {/* Adjacent premolar/root (tooth 35) */}
                    <path
                      d="M 225 48 C 250 48, 258 115, 250 185 C 245 232, 236 278, 226 278 C 214 278, 204 220, 200 160 C 196 100, 206 48, 225 48 Z"
                      fill="#E5E7EB"
                    />
                    <path d="M 223 115 L 224 235" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" opacity="0.55" />

                    {/* Molar crown + bifurcated roots (tooth 36) */}
                    <path
                      d="M 390 40 C 460 36, 488 85, 482 145 C 476 200, 456 270, 444 270 C 430 270, 422 215, 412 205 C 402 215, 396 272, 382 272 C 368 272, 344 205, 340 150 C 335 90, 350 42, 390 40 Z"
                      fill="#E5E7EB"
                    />
                    <path d="M 380 120 Q 382 195 381 248" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
                    <path d="M 432 120 Q 438 195 442 246" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" opacity="0.55" />

                    {/* AI Intrabony Defect Segmentation */}
                    {aiOverlay && (
                      <path
                        d="M 285 275 L 358 275 L 325 362 C 316 376, 304 374, 298 358 Z"
                        fill="rgba(20,184,166,0.28)"
                        stroke="#2DD4BF"
                        strokeWidth="2.5"
                        strokeDasharray="6 4"
                      />
                    )}

                    {/* Depth caliper + radiographic angle */}
                    {showMeasure && (
                      <g>
                        <line x1="252" y1="274" x2="252" y2="368" stroke="#F59E0B" strokeWidth="2.2" />
                        <line x1="244" y1="274" x2="260" y2="274" stroke="#F59E0B" strokeWidth="2.2" />
                        <line x1="244" y1="368" x2="260" y2="368" stroke="#F59E0B" strokeWidth="2.2" />

                        <rect x="148" y="306" width="84" height="28" rx="6" fill="#0F172A" stroke="#D97706" strokeWidth="1.2" />
                        <text x="190" y="324" textAnchor="middle" fill="#FBBF24" fontSize="13" fontWeight="700">
                          {depthOverride || currentCase.cbct.depth} mm
                        </text>

                        <rect x="422" y="316" width="76" height="28" rx="6" fill="#0F172A" stroke="#475569" strokeWidth="1" />
                        <text x="460" y="334" textAnchor="middle" fill="#F8FAFC" fontSize="13" fontWeight="700">
                          {currentCase.cbct.angle} deg
                        </text>
                      </g>
                    )}
                  </g>
                )}

                {activeView === "Sagittal" && (
                  <g>
                    <path d="M 100 280 Q 400 265 720 285 L 720 400 L 100 400 Z" fill="#4B5563" opacity="0.72" />
                    <path d="M 380 55 C 420 55 435 160 412 290 C 392 290 368 165 380 55 Z" fill="#E5E7EB" />
                    {aiOverlay && (
                      <path
                        d="M 412 255 L 478 270 L 424 352 Z"
                        fill="rgba(20,184,166,0.32)"
                        stroke="#2DD4BF"
                        strokeWidth="2.2"
                        strokeDasharray="5 4"
                      />
                    )}
                  </g>
                )}

                {activeView === "Axial" && (
                  <g>
                    <ellipse cx="410" cy="215" rx="220" ry="125" fill="#4B5563" opacity="0.65" />
                    <circle cx="330" cy="215" r="46" fill="#E5E7EB" />
                    <circle cx="485" cy="215" r="52" fill="#E5E7EB" />
                    {aiOverlay && (
                      <ellipse
                        cx="408"
                        cy="238"
                        rx="28"
                        ry="16"
                        fill="rgba(20,184,166,0.35)"
                        stroke="#2DD4BF"
                        strokeWidth="2.2"
                      />
                    )}
                  </g>
                )}

                {/* Legend card inside canvas */}
                <g transform="translate(556, 36)">
                  <rect width="225" height="114" rx="10" fill="rgba(15,23,42,0.88)" stroke="rgba(148,163,184,0.22)" />
                  <rect x="14" y="18" width="12" height="12" rx="2" fill="rgba(20,184,166,0.45)" stroke="#2DD4BF" />
                  <text x="34" y="28" fill="#E2E8F0" fontSize="12">Intrabony defect (AI)</text>

                  <rect x="14" y="42" width="12" height="12" rx="2" fill="#E5E7EB" />
                  <text x="34" y="52" fill="#E2E8F0" fontSize="12">Root and CEJ</text>

                  <rect x="14" y="66" width="12" height="12" rx="2" fill="#6B7280" />
                  <text x="34" y="76" fill="#E2E8F0" fontSize="12">Alveolar crest and bone</text>

                  <line x1="14" y1="96" x2="26" y2="96" stroke="#F59E0B" strokeWidth="2.5" />
                  <text x="34" y="100" fill="#E2E8F0" fontSize="12">Depth measurement</text>
                </g>

                {/* 5 mm Scale Bar */}
                <line x1="40" y1="382" x2="112" y2="382" stroke="#E2E8F0" strokeWidth="2" />
                <text x="40" y="400" fill="#94A3B8" fontSize="11">5 mm</text>
              </svg>
            </div>

            {/* Slice Scrubber */}
            <div className="pt-2.5 flex items-center gap-3">
              <span className="text-[11px] text-slate-400">Slice</span>
              <input
                type="range"
                min="1"
                max="412"
                value={sliceNum}
                onChange={(e) => setSliceNum(Number(e.target.value))}
                className="flex-1 accent-[#0D7A83]"
              />
            </div>

            {/* Bottom 3 Mini Thumbnails */}
            <div className="grid grid-cols-3 gap-3 pt-3">
              {[
                { key: "Sagittal", label: "Sagittal" },
                { key: "Axial", label: "Axial" },
                { key: "3D", label: "3D defect surface" },
              ].map((thumb) => (
                <button
                  key={thumb.key}
                  type="button"
                  onClick={() => thumb.key !== "3D" && setActiveView(thumb.key)}
                  className="rounded-xl bg-[#131C26] border border-slate-800 hover:border-[#0D7A83] p-2.5 text-left transition-colors"
                >
                  <div className="h-20 rounded-lg bg-[#0B1117] flex items-center justify-center overflow-hidden">
                    {thumb.key === "Sagittal" && (
                      <svg viewBox="0 0 160 80" className="w-full h-full">
                        <path d="M 10 56 Q 80 50 150 56 L 150 80 L 10 80 Z" fill="#4B5563" opacity="0.65" />
                        <path d="M 74 12 C 84 12 86 42 80 68 C 72 68 68 42 74 12 Z" fill="#E5E7EB" />
                        <path d="M 80 48 L 95 54 L 83 68 Z" fill="#0D7A83" />
                      </svg>
                    )}
                    {thumb.key === "Axial" && (
                      <svg viewBox="0 0 160 80" className="w-full h-full">
                        <ellipse cx="80" cy="40" rx="52" ry="28" fill="#4B5563" opacity="0.6" />
                        <circle cx="62" cy="40" r="11" fill="#E5E7EB" />
                        <circle cx="96" cy="40" r="12" fill="#E5E7EB" />
                        <ellipse cx="79" cy="48" rx="7" ry="4" fill="#0D7A83" />
                      </svg>
                    )}
                    {thumb.key === "3D" && (
                      <svg viewBox="0 0 160 80" className="w-full h-full">
                        <path d="M 16 62 Q 80 18 144 62 Z" fill="#1F2937" />
                        <path d="M 55 58 Q 80 28 105 58 Z" fill="rgba(20,184,166,0.35)" stroke="#2DD4BF" strokeWidth="1.8" />
                      </svg>
                    )}
                  </div>
                  <p className="text-[11.5px] text-slate-300 mt-1.5 font-medium">{thumb.label}</p>
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11.5px] text-slate-400">
            Illustrative rendering and demo measurements for design review.
          </p>
        </div>

        {/* Right 4 Columns: Radiographic Measures & Clinician Review */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <h2 className="text-[14.5px] font-bold text-slate-900 dark:text-white leading-snug">
                Radiographic measures
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E7F6EC] text-[#1D7A42] whitespace-nowrap">
                Segmentation confidence high
              </span>
            </div>

            <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
              {[
                ["Intrabony depth", `${depthOverride || currentCase.cbct.depth} mm`],
                ["Defect width", `${currentCase.cbct.width} mm`],
                ["Radiographic angle", `${currentCase.cbct.angle} deg`],
                ["Defect volume", `${currentCase.cbct.volume} mm3`],
                ["Wall configuration", currentCase.defect],
                ["Buccal plate thickness", `${currentCase.cbct.plate} mm`],
                ["Root proximity", `${currentCase.cbct.proximity} mm`],
                ["Bone density, defect floor", currentCase.cbct.density],
              ].map(([k, v]) => (
                <div key={k} className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                  <dd className="font-bold text-slate-900 dark:text-white tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h2 className="text-[14.5px] font-bold text-slate-900 dark:text-white">
              Clinician review
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
              Adjust any AI-derived value before it enters the prediction. Edits are logged.
            </p>

            <div className="mt-4">
              <label className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Defect depth override (mm)
              </label>
              <input
                type="number"
                step="0.1"
                value={depthOverride}
                onChange={(e) => setDepthOverride(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13.5px] text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-[#0D7A83] outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleAcceptAndPredict}
              className="mt-4 w-full py-2.5 px-4 rounded-lg bg-[#0D7A83] hover:bg-[#0A636B] text-white text-[13px] font-semibold shadow-sm transition-colors"
            >
              Accept and predict
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
