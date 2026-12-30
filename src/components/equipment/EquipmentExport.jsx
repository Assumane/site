import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Download, FileText, FileSpreadsheet, FileJson } from "lucide-react";

const DAMAGE_LABELS = {
  "cabo-rebentado": "Cabo Rebentado",
  "falta-posicionamento-geografico": "Falta Posicionamento GPS",
  "problema-leds": "Problema LED's",
  "bateria-danificada": "Bateria Danificada",
  "ponta-fixa-movel-danificada": "Ponta Fixa/Móvel Danificada",
  "placa-simcard-danificada": "Placa SIM CARD Danificada",
  "selo-extraviado": "Selo Extraviado",
  "outro": "Outro",
};

const ENTRY_TYPE_LABELS = {
  "danificacao-total": "Danificação Total",
  "backlog": "Backlog",
  "por-reparar": "Por Reparar",
};

function toRows(equipment) {
  return equipment.map(eq => ({
    "Modelo": eq.model || "",
    "Tipo": eq.seal_type || "",
    "Fabricante": eq.supplier || "",
    "Número do Selo": eq.equipment_number || "",
    "Corredor": eq.corridor || "",
    "Observação": eq.notes || "",
    "Nome": eq.name || "",
    "Estado": eq.status || "",
    "Tipo Entrada": ENTRY_TYPE_LABELS[eq.entry_type] || eq.entry_type || "",
    "Tipo Avaria": DAMAGE_LABELS[eq.damage_type] || eq.damage_type || "",
    "Necessário Reparar": eq.required_repair || "",
    "Data Reparação": eq.repair_date || "",
    "Observações Reparação": eq.repair_notes || "",
    "Nº Série": eq.serial_number || "",
    "Localização": eq.location || "",
  }));
}

function exportCSV(equipment, filename = "activos") {
  const rows = toRows(equipment);
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(";"),
    ...rows.map(r => headers.map(h => `"${String(r[h] || "").replace(/"/g, '""')}"`).join(";")),
  ].join("\n");
  download(csv, `${filename}.csv`, "text/csv;charset=utf-8;");
}

function exportJSON(equipment, filename = "activos") {
  const data = JSON.stringify(toRows(equipment), null, 2);
  download(data, `${filename}.json`, "application/json");
}

function exportTXT(equipment, filename = "activos") {
  const rows = toRows(equipment);
  const txt = rows.map(r =>
    Object.entries(r).map(([k, v]) => `${k}: ${v}`).join("\n")
  ).join("\n\n---\n\n");
  download(txt, `${filename}.txt`, "text/plain");
}

function download(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function EquipmentExport({ equipment, label = "Exportar" }) {
  const filename = `activos-${new Date().toISOString().split("T")[0]}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs">
          <Download className="w-3.5 h-3.5 mr-1.5" />{label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportCSV(equipment, filename)}>
          <FileSpreadsheet className="w-4 h-4 mr-2 text-emerald-600" />Exportar CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportJSON(equipment, filename)}>
          <FileJson className="w-4 h-4 mr-2 text-blue-600" />Exportar JSON
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportTXT(equipment, filename)}>
          <FileText className="w-4 h-4 mr-2 text-slate-600" />Exportar TXT
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}