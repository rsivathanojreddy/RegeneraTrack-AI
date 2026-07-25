import { AlertCircle, ShieldAlert, ShieldCheck } from "lucide-react";

export default function RiskMeter({ riskLevel, successProbability }) {
  const isLow = riskLevel === "Low";
  const isMed = riskLevel === "Medium";
  const isHigh = riskLevel === "High";

  const config = {
    Low: {
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500",
      bgLight: "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800",
      icon: ShieldCheck,
      desc: "Optimal candidate for regenerative surgical intervention.",
    },
    Medium: {
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500",
      bgLight: "bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800",
      icon: AlertCircle,
      desc: "Moderate prognosis. Requires pre-op systemic & bio-factor optimization.",
    },
    High: {
      color: "text-rose-600 dark:text-rose-400",
      bg: "bg-rose-500",
      bgLight: "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800",
      icon: ShieldAlert,
      desc: "Guarded prognosis. Non-surgical re-evaluation & therapy advised.",
    },
  };

  const active = config[riskLevel] || config.Low;
  const Icon = active.icon;

  return (
    <div className={`p-5 rounded-2xl border ${active.bgLight} transition-all`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Icon className={`w-5 h-5 ${active.color}`} />
          <h3 className="font-bold text-sm text-gray-900 dark:text-white">Risk Meter Classification</h3>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-white ${active.bg}`}>
          {riskLevel} Risk
        </span>
      </div>

      <p className="text-xs text-gray-600 dark:text-gray-300 mb-4">{active.desc}</p>

      {/* Visual meter bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
          <span>High Risk (0-44%)</span>
          <span>Medium (45-69%)</span>
          <span>Low Risk (70-100%)</span>
        </div>
        <div className="h-3 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden flex relative">
          <div className="w-[45%] bg-rose-500/80"></div>
          <div className="w-[25%] bg-amber-500/80"></div>
          <div className="w-[30%] bg-emerald-500/80"></div>

          {/* Indicator Marker */}
          <div
            className="absolute top-0 bottom-0 w-1.5 bg-white dark:bg-gray-900 border border-gray-900 shadow-md transition-all duration-500"
            style={{ left: `${Math.min(98, Math.max(2, successProbability))}%` }}
          ></div>
        </div>
      </div>
    </div>
  );
}
