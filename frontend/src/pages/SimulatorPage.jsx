import { useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CLINICAL_DEMO_CASES } from "../data/demoCases";

export default function SimulatorPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialId = searchParams.get("patient_id") || "RT-24817";
  const selectedCase =
    CLINICAL_DEMO_CASES.find((c) => c.id === initialId) || CLINICAL_DEMO_CASES[0];

  const [protocol, setProtocol] = useState("emd_graft");
  const [wallCount, setWallCount] = useState(selectedCase.defect === "1-wall" ? 1 : selectedCase.defect === "2-wall" ? 2 : 3);
  const [defectDepth, setDefectDepth] = useState(selectedCase.cbct.depth);
  const [smokingStopped, setSmokingStopped] = useState(false);
  const [mmp8Controlled, setMmp8Controlled] = useState(false);

  const sim = useMemo(() => {
    let prob = 52;
    if (wallCount === 3) prob += 16;
    else if (wallCount === 2) prob += 6;
    else prob -= 10;

    if (defectDepth >= 5) prob += 4;
    if (protocol === "emd_graft") prob += 9;
    else if (protocol === "gtr_membrane") prob += 7;
    else if (protocol === "mist") prob += 5;

    if (smokingStopped) prob += 8;
    if (mmp8Controlled) prob += 7;

    prob = Math.max(18, Math.min(92, Math.round(prob)));
    const low = Math.max(10, prob - 8);
    const high = Math.min(97, prob + 7);
    const label = prob >= 70 ? "Favourable" : prob >= 45 ? "Borderline" : "Unfavourable";
    return { prob, low, high, label };
  }, [protocol, wallCount, defectDepth, smokingStopped, mmp8Controlled]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight">
            What-if treatment simulator
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            {selectedCase.full_name} &middot; {selectedCase.id} &middot; tooth {selectedCase.site}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/prediction?patient_id=${selectedCase.id}`)}
          className="px-4 py-2 bg-[#0D7A83] hover:bg-[#0A636B] text-white text-[13px] font-semibold rounded-lg"
        >
          Open calibrated prediction
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Modifiable surgical &amp; host parameters
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Surgical regenerative protocol
              </label>
              <select
                value={protocol}
                onChange={(e) => setProtocol(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="emd_graft">EMD + Xenograft (MIMS)</option>
                <option value="gtr_membrane">GTR with Collagen Membrane</option>
                <option value="mist">Minimally Invasive Flap (MIST)</option>
                <option value="open_flap">Open Flap Debridement Only</option>
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Defect bony wall count
              </label>
              <select
                value={wallCount}
                onChange={(e) => setWallCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value={3}>3-wall intrabony defect</option>
                <option value={2}>2-wall intrabony defect</option>
                <option value={1}>1-wall intrabony defect</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <span>Intrabony defect depth (mm)</span>
              <span className="tabular-nums">{defectDepth.toFixed(1)} mm</span>
            </div>
            <input
              type="range"
              min="2.5"
              max="10.0"
              step="0.1"
              value={defectDepth}
              onChange={(e) => setDefectDepth(Number(e.target.value))}
              className="w-full accent-[#0D7A83]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-[13px]">
              <input
                type="checkbox"
                checked={smokingStopped}
                onChange={(e) => setSmokingStopped(e.target.checked)}
                className="w-4 h-4 accent-[#0D7A83]"
              />
              <span>Pre-op smoking cessation achieved</span>
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer text-[13px]">
              <input
                type="checkbox"
                checked={mmp8Controlled}
                onChange={(e) => setMmp8Controlled(e.target.checked)}
                className="w-4 h-4 accent-[#0D7A83]"
              />
              <span>Phase I reduced GCF MMP-8 &lt; 60 ng/mL</span>
            </label>
          </div>
        </div>

        <div className="bg-white dark:bg-[#132234] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400">
              Simulated calibrated probability
            </p>
            <p className="text-4xl font-extrabold text-[#0D7A83] dark:text-teal-400 mt-3 tabular-nums">
              {sim.prob}%
            </p>
            <p className="text-[13px] text-slate-500 mt-1 tabular-nums">
              90% interval: {sim.low}% to {sim.high}%
            </p>
            <span className="inline-block mt-3 px-3 py-1 rounded-full text-xs font-semibold bg-[#E7F6EC] text-[#1D7A42]">
              {sim.label}
            </span>
          </div>
          <p className="text-[11.5px] text-slate-400 mt-6">
            Clinical decision support simulation. Predictions inform, and never replace, surgical judgement.
          </p>
        </div>
      </div>
    </div>
  );
}
