import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet, FileText, RotateCcw } from "lucide-react";

export default function FinanceFilters({
  corridor, setCorridor,
  sealType, setSealType,
  startDate, setStartDate,
  endDate, setEndDate,
  monthYear, setMonthYear,
  terminal, setTerminal,
  technician, setTechnician,
  maintenanceType, setMaintenanceType,
  terminals, technicians,
  onExportExcel, onExportPdf, onExportCsv,
  onReset,
}) {
  const handleMonthYearChange = (val) => {
    setMonthYear(val);
    if (val) {
      const [year, month] = val.split("-").map(Number);
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(end.toISOString().split("T")[0]);
    } else {
      setStartDate("");
      setEndDate("");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2 flex-wrap">
        {/* Corredor */}
        <div>
          <label className="text-[11px] text-slate-500 font-medium block mb-1">Corredor</label>
          <Select value={corridor} onValueChange={setCorridor}>
            <SelectTrigger className="w-32 bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="Norte">Norte</SelectItem>
              <SelectItem value="Centro">Centro</SelectItem>
              <SelectItem value="Sul">Sul</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Tipo de Selo */}
        <div>
          <label className="text-[11px] text-slate-500 font-medium block mb-1">Tipo de Selo</label>
          <Select value={sealType} onValueChange={setSealType}>
            <SelectTrigger className="w-36 bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="Granel">Granel</SelectItem>
              <SelectItem value="Contentor">Contentor</SelectItem>
              <SelectItem value="Combustivel">Combustível</SelectItem>
              <SelectItem value="Master">Master</SelectItem>
              <SelectItem value="Slave">Slave</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Terminal */}
        <div>
          <label className="text-[11px] text-slate-500 font-medium block mb-1">Terminal</label>
          <Select value={terminal} onValueChange={setTerminal}>
            <SelectTrigger className="w-36 bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {terminals.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Técnico */}
        <div>
          <label className="text-[11px] text-slate-500 font-medium block mb-1">Técnico</label>
          <Select value={technician} onValueChange={setTechnician}>
            <SelectTrigger className="w-40 bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {technicians.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Tipo de Manutenção */}
        <div>
          <label className="text-[11px] text-slate-500 font-medium block mb-1">Tipo Manut.</label>
          <Select value={maintenanceType} onValueChange={setMaintenanceType}>
            <SelectTrigger className="w-32 bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="correctiva">Correctiva</SelectItem>
              <SelectItem value="preventiva">Preventiva</SelectItem>
              <SelectItem value="instalacao">Instalação</SelectItem>
              <SelectItem value="inspecao">Inspecção</SelectItem>
              <SelectItem value="outro">Outro</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-end gap-2 flex-wrap">
        {/* Mês/Ano rápido */}
        <div>
          <label className="text-[11px] text-slate-500 font-medium block mb-1">Mês/Ano</label>
          <Input
            type="month"
            value={monthYear}
            onChange={(e) => handleMonthYearChange(e.target.value)}
            className="w-36 bg-white h-9"
          />
        </div>
        {/* Data inicial */}
        <div>
          <label className="text-[11px] text-slate-500 font-medium block mb-1">Data inicial</label>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setMonthYear(""); }}
            className="w-36 bg-white h-9"
          />
        </div>
        {/* Data final */}
        <div>
          <label className="text-[11px] text-slate-500 font-medium block mb-1">Data final</label>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setMonthYear(""); }}
            className="w-36 bg-white h-9"
          />
        </div>

        {/* Reset */}
        <Button variant="ghost" size="sm" onClick={onReset} className="h-9 text-slate-500">
          <RotateCcw className="w-3.5 h-3.5 mr-1" />Limpar
        </Button>

        {/* Export buttons */}
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={onExportCsv} className="h-9 bg-white">
            <FileText className="w-4 h-4 mr-1.5" />CSV
          </Button>
          <Button variant="outline" size="sm" onClick={onExportExcel} className="h-9 bg-white">
            <FileSpreadsheet className="w-4 h-4 mr-1.5" />Excel
          </Button>
          <Button variant="outline" size="sm" onClick={onExportPdf} className="h-9 bg-white">
            <FileText className="w-4 h-4 mr-1.5" />PDF
          </Button>
        </div>
      </div>
    </div>
  );
}