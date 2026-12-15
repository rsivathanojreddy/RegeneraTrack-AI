import { TrendingUp, TrendingDown } from "lucide-react";

export default function ShapChart({ contributions = [] }) {
  if (!contributions || contributions.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800 text-center text-xs text-gray-500">
        No specific SHAP feature contributions recorded for this prediction.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          SHAP Explainable AI (XAI) Contributing Factors
        </h4>
        <span className="text-[11px] text-gray-400">Multimodal Feature Impact</span>
      </div>

      <div className="space-y-2.5">
        {contributions.map((item, idx) => {
          const isPos = item.direction === "positive" || (typeof item.contribution === "number" && item.contribution >= 0);
          
          let impactStr = item.impact;
          if (!impactStr) {
            const val = item.contribution !== undefined ? item.contribution : 5;
            impactStr = `${val >= 0 ? "+" : ""}${val}%`;
          }

          const rawVal = typeof item.contribution === "number" 
            ? Math.abs(item.contribution) 
            : parseFloat(String(impactStr).replace("%", "").replace("+", "").replace("-", "")) || 5;
            
          const barWidth = Math.min(100, Math.max(12, rawVal * 5 + 10));

          return (
            <div key={idx} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-750">
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <div className="flex items-center gap-2">
                  {isPos ? (
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  )}
                  <span className="text-gray-900 dark:text-white">{item.feature}</span>
                  {item.category && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-medium">
                      {item.category}
                    </span>
                  )}
                </div>
                <span className={`font-bold ${isPos ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {impactStr}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="h-2 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    isPos ? "bg-emerald-500" : "bg-rose-500"
                  }`}
                  style={{ width: `${barWidth}%` }}
                ></div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
