import { Lightbulb } from "lucide-react";

/**
 * Painel de Observações Inteligentes — frases geradas automaticamente
 * a partir dos dados filtrados (variações, distribuições, alertas).
 */
export default function InsightsPanel({ items }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
          <Lightbulb className="w-4 h-4 text-amber-600" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-slate-800">Principais Destaques</h3>
          <p className="text-xs text-slate-500">Maiores ocorrências, indicadores críticos e variações relevantes — derivados dos dados</p>
        </div>
      </div>
      <ul className="space-y-2.5">
        {items.map((insight, i) => (
          <li key={i} className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50/60 border border-amber-100">
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center mt-0.5">
              {i + 1}
            </span>
            <p className="text-sm text-slate-700 leading-relaxed">{insight}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}