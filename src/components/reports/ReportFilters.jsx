import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PERIOD_OPTIONS } from "@/lib/reportsPeriods";

export default function ReportFilters({ filters, onChange }) {
  const { period, corridor, customStart, customEnd } = filters;

  return (
    <div className="flex flex-wrap items-end gap-3 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
      <div className="flex flex-col gap-1">
        <Label className="text-xs text-slate-500">Período</Label>
        <Select
          value={period}
          onValueChange={(v) => onChange({ ...filters, period: v })}
        >
          <SelectTrigger className="w-44 h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIOD_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {period === "custom" && (
        <>
          <div className="flex flex-col gap-1">
            <Label className="text-xs text-slate-500">De</Label>
            <Input
              type="date"
              value={customStart || ""}
              onChange={(e) => onChange({ ...filters, customStart: e.target.value })}
              className="w-36 h-8 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-xs text-slate-500">Até</Label>
            <Input
              type="date"
              value={customEnd || ""}
              onChange={(e) => onChange({ ...filters, customEnd: e.target.value })}
              className="w-36 h-8 text-sm"
            />
          </div>
        </>
      )}

      <div className="flex flex-col gap-1">
        <Label className="text-xs text-slate-500">Corredor</Label>
        <Select
          value={corridor}
          onValueChange={(v) => onChange({ ...filters, corridor: v })}
        >
          <SelectTrigger className="w-36 h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="Norte">Norte</SelectItem>
            <SelectItem value="Centro">Centro</SelectItem>
            <SelectItem value="Sul">Sul</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}