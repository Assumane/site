import { BookOpen } from "lucide-react";
import { METHODOLOGY } from "@/lib/reportsKpis";

export default function MethodologySection() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <BookOpen className="w-5 h-5 text-[#213773]" />
        <h3 className="text-lg font-semibold text-slate-800">{METHODOLOGY.title}</h3>
      </div>
      <div className="space-y-3">
        {METHODOLOGY.items.map((item, i) => (
          <div key={i} className="border-l-2 border-[#213773] pl-3">
            <p className="text-sm font-semibold text-[#213773]">{item.indicator}</p>
            <p className="text-sm text-slate-600 mt-0.5">{item.definition}</p>
          </div>
        ))}
      </div>
    </div>
  );
}