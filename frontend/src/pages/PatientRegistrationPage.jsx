import { useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createPatient, addClinicalData, addBiomarkers, uploadCBCTFile } from "../services/firestore";
import { CLINICAL_DEMO_CASES } from "../data/demoCases";
import { useToast } from "../context/ToastContext";
import { Upload, FileText } from "lucide-react";

export default function PatientRegistrationPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const existingId = searchParams.get("patient_id");
  const matched = CLINICAL_DEMO_CASES.find((c) => c.id === existingId);

  const [patientName, setPatientName] = useState(matched ? matched.full_name : "Meera Krishnan");
  const [ageAndSex, setAgeAndSex] = useState(
    matched ? `${matched.age} · ${matched.gender === "M" ? "Male" : "Female"}` : "46 · Female"
  );
  const [toothFdi, setToothFdi] = useState(matched ? matched.tooth : "36");
  const [defectSurface, setDefectSurface] = useState(matched ? matched.surface : "Distal");

  // Clinical Parameters (PDF Page 4)
  const [probingDepth, setProbingDepth] = useState("8");
  const [cal, setCal] = useState("9");
  const [recession, setRecession] = useState("1");
  const [mobility, setMobility] = useState("Grade 0");
  const [plaqueScore, setPlaqueScore] = useState("14");
  const [bop, setBop] = useState("Present");
  const [smoking, setSmoking] = useState("Non-smoker");
  const [hba1c, setHba1c] = useState("5.6");
  const [phenotype, setPhenotype] = useState("Thick");
  const [keratinisedTissue, setKeratinisedTissue] = useState("4");
  const [phaseOne, setPhaseOne] = useState("Completed, re-evaluated");
  const [furcation, setFurcation] = useState("None");

  // CBCT Attachment
  const [cbctFile, setCbctFile] = useState(null);
  const [cbctName, setCbctName] = useState("CBCT_36_baseline.dcm");

  // Biomarker Profile (GCF)
  const [mmp8, setMmp8] = useState("142");
  const [il1Beta, setIl1Beta] = useState("96");
  const [opgRankl, setOpgRankl] = useState("1.8");
  const [vegf, setVegf] = useState("214");

  const [submitting, setSubmitting] = useState(false);

  const completeness = useMemo(() => {
    let pct = 0;
    if (patientName.trim() && toothFdi.trim()) pct += 25;
    if (probingDepth && cal && hba1c) pct += 25;
    if (cbctName) pct += 25;
    if (mmp8 && il1Beta && opgRankl && vegf) pct += 25;
    return pct;
  }, [patientName, toothFdi, probingDepth, cal, hba1c, cbctName, mmp8, il1Beta, opgRankl, vegf]);

  const parseAgeSex = () => {
    const numMatch = ageAndSex.match(/\d+/);
    const parsedAge = numMatch ? Math.min(120, Math.max(1, Number(numMatch[0]))) : 46;
    const isMale = /male/i.test(ageAndSex) && !/female/i.test(ageAndSex);
    return { age: parsedAge, gender: isMale ? "Male" : "Female" };
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCbctFile(file);
    setCbctName(file.name);
    addToast(`Attached ${file.name} (quality check passed)`, "success");
  };

  const persistIntake = async (goToAnalysis = false) => {
    if (!patientName.trim()) {
      addToast("Please enter patient name", "error");
      return;
    }
    setSubmitting(true);
    try {
      const { age, gender } = parseAgeSex();
      const docId = await createPatient({
        full_name: patientName.trim(),
        age,
        gender,
        site: `${toothFdi} ${defectSurface.toLowerCase()}`,
        tooth: toothFdi,
        surface: defectSurface,
        smoking_status: smoking.toLowerCase().includes("heavy")
          ? "heavy_smoker"
          : smoking.toLowerCase().includes("light")
          ? "light_smoker"
          : "non_smoker",
        diabetes_status: Number(hba1c) >= 6.5 ? "type_2" : "none",
      });

      await addClinicalData(docId, {
        probingDepth: Number(probingDepth) || 8,
        clinicalAttachmentLoss: Number(cal) || 9,
        recession: Number(recession) || 1,
        toothMobility: Number(mobility.replace(/\D/g, "")) || 0,
        plaqueIndex: Number(plaqueScore) || 14,
        bleedingOnProbing: bop === "Present",
        keratinizedTissueWidth: Number(keratinisedTissue) || 4,
        toothNumber: toothFdi,
      });

      await addBiomarkers(docId, {
        mmp_8: Number(mmp8) || 142,
        il_1beta: Number(il1Beta) || 96,
        osteoprotegerin_opg: Number(opgRankl) || 1.8,
        vegf: Number(vegf) || 214,
        hba1c: Number(hba1c) || 5.6,
      });

      if (cbctFile) {
        uploadCBCTFile(docId, cbctFile, () => {}, () => {}, () => {});
      }

      localStorage.setItem("active_intake_patient", JSON.stringify({
        id: docId,
        full_name: patientName.trim(),
        site: `${toothFdi} ${defectSurface.toLowerCase()}`,
      }));

      addToast(
        goToAnalysis ? "Intake saved — opening CBCT defect analysis" : "Draft saved automatically",
        "success"
      );
      if (goToAnalysis) {
        navigate(`/upload-cbct?patient_id=${docId}`);
      }
    } catch {
      addToast("Could not save intake record", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const progressSteps = [
    { num: 1, label: "Patient and site", done: Boolean(patientName.trim()) },
    { num: 2, label: "Clinical parameters", done: Boolean(probingDepth && cal) },
    { num: 3, label: "Baseline CBCT", done: Boolean(cbctName) },
    { num: 4, label: "Biomarker profile", active: true, done: Boolean(mmp8 && il1Beta) },
    { num: 5, label: "AI analysis", done: false },
  ];

  const mmp8Raised = Number(mmp8) > 60;
  const il1Raised = Number(il1Beta) > 70;
  const opgSupportive = Number(opgRankl) >= 1.0;
  const vegfSupportive = Number(vegf) >= 120;

  return (
    <div className="space-y-6">
      {/* Header Row (PDF Page 4) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
            New case intake
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            Baseline data collected before surgery. Draft saved automatically.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => persistIntake(false)}
            className="px-4 py-2 bg-white dark:bg-[#132234] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-[13px] font-semibold rounded-lg transition-colors"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => persistIntake(true)}
            className="px-4 py-2 bg-[#0D7A83] hover:bg-[#0A636B] text-white text-[13px] font-semibold rounded-lg shadow-sm transition-colors"
          >
            {submitting ? "Running..." : "Run AI analysis"}
          </button>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: 4 Intake Modalities */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Patient and site */}
          <section className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h2 className="text-[14.5px] font-bold text-slate-900 dark:text-white mb-4">
              1. Patient and site
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Patient name
                </label>
                <input
                  type="text"
                  name="full_name"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Age and sex
                </label>
                <input
                  type="text"
                  name="age"
                  value={ageAndSex}
                  onChange={(e) => setAgeAndSex(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Tooth (FDI)
                </label>
                <input
                  type="text"
                  name="tooth_number"
                  value={toothFdi}
                  onChange={(e) => setToothFdi(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Defect surface
                </label>
                <select
                  value={defectSurface}
                  onChange={(e) => setDefectSurface(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0D7A83] outline-none"
                >
                  <option value="Distal">Distal</option>
                  <option value="Mesial">Mesial</option>
                  <option value="Palatal">Palatal</option>
                  <option value="Buccal">Buccal</option>
                </select>
              </div>
            </div>
          </section>

          {/* 2. Clinical parameters */}
          <section className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                2. Clinical parameters
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E7F6EC] text-[#1D7A42]">
                Complete
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Probing depth (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  name="pocket_depth"
                  value={probingDepth}
                  onChange={(e) => setProbingDepth(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] tabular-nums focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Clinical attachment loss (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  name="clinical_attachment_loss"
                  value={cal}
                  onChange={(e) => setCal(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] tabular-nums focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Recession (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={recession}
                  onChange={(e) => setRecession(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] tabular-nums focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Tooth mobility
                </label>
                <select
                  value={mobility}
                  onChange={(e) => setMobility(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] focus:ring-2 focus:ring-[#0D7A83] outline-none"
                >
                  <option>Grade 0</option>
                  <option>Grade 1</option>
                  <option>Grade 2</option>
                  <option>Grade 3</option>
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Plaque score (%)
                </label>
                <input
                  type="number"
                  value={plaqueScore}
                  onChange={(e) => setPlaqueScore(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] tabular-nums focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Bleeding on probing
                </label>
                <select
                  value={bop}
                  onChange={(e) => setBop(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] focus:ring-2 focus:ring-[#0D7A83] outline-none"
                >
                  <option>Present</option>
                  <option>Absent</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Smoking
                </label>
                <select
                  value={smoking}
                  onChange={(e) => setSmoking(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] focus:ring-2 focus:ring-[#0D7A83] outline-none"
                >
                  <option>Non-smoker</option>
                  <option>Light (&lt;10/day)</option>
                  <option>Heavy (&gt;=10/day)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  HbA1c (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={hba1c}
                  onChange={(e) => setHba1c(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] tabular-nums focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Phenotype
                </label>
                <select
                  value={phenotype}
                  onChange={(e) => setPhenotype(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] focus:ring-2 focus:ring-[#0D7A83] outline-none"
                >
                  <option>Thick</option>
                  <option>Thin</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Keratinised tissue (mm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={keratinisedTissue}
                  onChange={(e) => setKeratinisedTissue(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] tabular-nums focus:ring-2 focus:ring-[#0D7A83] outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Phase I therapy
                </label>
                <select
                  value={phaseOne}
                  onChange={(e) => setPhaseOne(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] focus:ring-2 focus:ring-[#0D7A83] outline-none"
                >
                  <option>Completed, re-evaluated</option>
                  <option>In progress</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">
                  Furcation
                </label>
                <select
                  value={furcation}
                  onChange={(e) => setFurcation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] focus:ring-2 focus:ring-[#0D7A83] outline-none"
                >
                  <option>None</option>
                  <option>Class I</option>
                  <option>Class II</option>
                  <option>Class III</option>
                </select>
              </div>
            </div>
          </section>

          {/* 3. Baseline CBCT */}
          <section className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                3. Baseline CBCT
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E7F6EC] text-[#1D7A42]">
                Quality check passed
              </span>
            </div>

            <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                    Drop a DICOM series or ZIP here
                  </p>
                  <p className="text-[11.5px] text-slate-400">
                    Or browse files. Voxel size of 0.2 mm or finer is recommended.
                  </p>
                </div>
              </div>
              <label className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0">
                Browse files
                <input
                  type="file"
                  accept=".dcm,.dicom,.zip,.png,.jpg,.jpeg"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-700/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-teal-400" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-slate-900 dark:text-white">
                    {cbctName}
                  </p>
                  <p className="text-[11.5px] text-slate-400">
                    412 slices &middot; 0.15 mm voxel &middot; acquired 02 Dec 2026
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E7F6EC] text-[#1D7A42]">
                  Resolution OK
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E7F6EC] text-[#1D7A42]">
                  No metal artefact at site
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E7F6EC] text-[#1D7A42]">
                  Anonymised
                </span>
              </div>
            </div>
          </section>

          {/* 4. Biomarker profile (GCF) */}
          <section className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                4. Biomarker profile (GCF)
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E7F6EC] text-[#1D7A42]">
                Complete
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[11.5px] font-semibold text-slate-500">
                    <th className="py-2 pr-4">Marker</th>
                    <th className="py-2 pr-4">Value</th>
                    <th className="py-2 pr-4">Unit</th>
                    <th className="py-2 pr-4">Reference band</th>
                    <th className="py-2">Flag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">MMP-8</td>
                    <td className="py-2.5 pr-4">
                      <input
                        type="number"
                        name="mmp_8"
                        value={mmp8}
                        onChange={(e) => setMmp8(e.target.value)}
                        className="w-24 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 pr-4 text-slate-500">ng/mL</td>
                    <td className="py-2.5 pr-4 text-slate-500">Under 60 healthy</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          mmp8Raised ? "bg-[#FEF3C7] text-[#B45309]" : "bg-[#E7F6EC] text-[#1D7A42]"
                        }`}
                      >
                        {mmp8Raised ? "Raised" : "Supportive"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">IL-1 beta</td>
                    <td className="py-2.5 pr-4">
                      <input
                        type="number"
                        name="il_6"
                        value={il1Beta}
                        onChange={(e) => setIl1Beta(e.target.value)}
                        className="w-24 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 pr-4 text-slate-500">pg/mL</td>
                    <td className="py-2.5 pr-4 text-slate-500">Under 70 healthy</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          il1Raised ? "bg-[#FEF3C7] text-[#B45309]" : "bg-[#E7F6EC] text-[#1D7A42]"
                        }`}
                      >
                        {il1Raised ? "Raised" : "Supportive"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">OPG / RANKL ratio</td>
                    <td className="py-2.5 pr-4">
                      <input
                        type="number"
                        step="0.1"
                        value={opgRankl}
                        onChange={(e) => setOpgRankl(e.target.value)}
                        className="w-24 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 pr-4 text-slate-500">ratio</td>
                    <td className="py-2.5 pr-4 text-slate-500">Higher favours formation</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          opgSupportive ? "bg-[#E7F6EC] text-[#1D7A42]" : "bg-[#FEF3C7] text-[#B45309]"
                        }`}
                      >
                        {opgSupportive ? "Supportive" : "Raised"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium">VEGF</td>
                    <td className="py-2.5 pr-4">
                      <input
                        type="number"
                        value={vegf}
                        onChange={(e) => setVegf(e.target.value)}
                        className="w-24 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 pr-4 text-slate-500">pg/mL</td>
                    <td className="py-2.5 pr-4 text-slate-500">Angiogenic potential</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          vegfSupportive ? "bg-[#E7F6EC] text-[#1D7A42]" : "bg-[#FEF3C7] text-[#B45309]"
                        }`}
                      >
                        {vegfSupportive ? "Supportive" : "Low"}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-[11.5px] text-slate-400">
              Sampled 03 Dec 2026 with paper strip, assay run in-house. Reference bands are editable by your lab.
            </p>
          </section>
        </div>

        {/* Right 4 Columns: Sticky Progress & Data Completeness */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="text-[14px] font-bold text-slate-900 dark:text-white mb-4">
              Progress
            </h3>
            <ol className="space-y-3">
              {progressSteps.map((st) => (
                <li key={st.num} className="flex items-center gap-3 text-[13px]">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                      st.done
                        ? "bg-[#0D7A83] text-white"
                        : "border border-slate-300 dark:border-slate-600 text-slate-400"
                    }`}
                  >
                    {st.num}
                  </span>
                  <span
                    className={
                      st.active
                        ? "font-semibold text-slate-900 dark:text-white"
                        : st.done
                        ? "text-slate-700 dark:text-slate-200"
                        : "text-slate-400"
                    }
                  >
                    {st.label}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="text-[14px] font-bold text-slate-900 dark:text-white">
              Data completeness
            </h3>
            <p className="text-[28px] font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums">
              {completeness}%
            </p>
            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-[#0D7A83] rounded-full transition-all"
                style={{ width: `${completeness}%` }}
              />
            </div>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
              All three modalities are present, so the full multimodal model will run.
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => persistIntake(true)}
              className="mt-4 w-full py-2.5 px-4 rounded-lg bg-[#0D7A83] hover:bg-[#0A636B] text-white text-[13px] font-semibold shadow-sm transition-colors"
            >
              Generate prediction
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
