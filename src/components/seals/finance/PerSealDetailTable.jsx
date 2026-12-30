import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronUp, Wrench } from "lucide-react";
import { useTranslation } from "@/lib/i18n";

function fmtMZN(v) {
  return `${(v || 0).toLocaleString("pt-PT", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} MZN`;
}

export default function PerSealDetailTable({ perSeal }) {
  const [expanded, setExpanded] = useState(null);

  if (!perSeal || perSeal.length === 0) {
    return (
      <Card className="p-4 border border-slate-200 bg-white">
        <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
          <Wrench className="w-4 h-4 text-blue-500" />Detalhe Individual por Selo
        </h4>
        <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
      </Card>
    );
  }

  return (
    <Card className="p-4 border border-slate-200 bg-white">
      <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
        <Wrench className="w-4 h-4 text-blue-500" />Detalhe Individual por Selo
        <span className="text-[10px] text-slate-400 font-normal">({perSeal.length} selos — clique para ver peças utilizadas)</span>
      </h4>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className="text-left text-slate-500 w-6"></th>
              <th className="text-left text-slate-500">Selo</th>
              <th className="text-left text-slate-500">Tipo</th>
              <th className="text-left text-slate-500">Fabricante</th>
              <th className="text-left text-slate-500">Corredor</th>
              <th className="text-right text-slate-500">Interv.</th>
              <th className="text-right text-slate-500">Custo Total</th>
            </tr>
          </thead>
          <tbody>
            {perSeal.map((seal) => (
              <SealDetailRow
                key={seal.equipment_id}
                seal={seal}
                isExpanded={expanded === seal.equipment_id}
                onToggle={() => setExpanded(expanded === seal.equipment_id ? null : seal.equipment_id)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function SealDetailRow({ seal, isExpanded, onToggle }) {
  const { t } = useTranslation();
  return (
    <>
      <tr
        className="border-b border-slate-100 cursor-pointer hover:bg-slate-50"
        onClick={onToggle}
      >
        <td className="py-2 text-slate-400">
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </td>
        <td className="py-2 text-slate-700 font-mono font-semibold">{seal.equipment_number}</td>
        <td className="py-2"><Badge variant="outline" className="text-[10px]">{seal.seal_type}</Badge></td>
        <td className="py-2 text-slate-600">{seal.supplier}</td>
        <td className="py-2 text-slate-600">{seal.corridor}</td>
        <td className="py-2 text-right">{seal.interventions}</td>
        <td className="py-2 text-right font-bold text-slate-800">{fmtMZN(seal.totalCost)}</td>
      </tr>
      {isExpanded && (
        <tr className="bg-slate-50/60">
          <td colSpan={7} className="p-3">
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left text-slate-500 font-semibold">Data</th>
                    <th className="text-left text-slate-500 font-semibold">Peça</th>
                    <th className="text-left text-slate-500 font-semibold">Código</th>
                    <th className="text-right text-slate-500 font-semibold">Qtd.</th>
                    <th className="text-right text-slate-500 font-semibold">{t("finance.catalog_price")}</th>
                    <th className="text-right text-slate-500 font-semibold">Custo Linha</th>
                    <th className="text-left text-slate-500 font-semibold">Técnico</th>
                  </tr>
                </thead>
                <tbody>
                  {(seal.partsDetail || []).map((p, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-1.5 text-slate-500">{p.date || "—"}</td>
                      <td className="py-1.5 text-slate-700">{p.part_name || "—"}</td>
                      <td className="py-1.5 text-slate-500 font-mono">{p.part_code || "—"}</td>
                      <td className="py-1.5 text-right text-slate-700">{p.quantity}</td>
                      <td className="py-1.5 text-right text-slate-600">
                        {p.unit_cost > 0 ? fmtMZN(p.unit_cost) : <span className="text-amber-600">N/D</span>}
                      </td>
                      <td className="py-1.5 text-right font-semibold text-slate-700">
                        {p.line_cost > 0 ? fmtMZN(p.line_cost) : <span className="text-amber-600">N/D</span>}
                      </td>
                      <td className="py-1.5 text-slate-500">{p.technician || "—"}</td>
                    </tr>
                  ))}
                  {(seal.partsDetail || []).length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-3 text-center text-slate-400 italic">Sem peças registadas.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-2 text-[10px] text-slate-400 italic">
              {t("finance.formula")}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}