import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { Upload, Download, Loader2, FileSpreadsheet } from "lucide-react";
import { normalizeManufacturer } from "@/lib/sealConfig";

const STATUS_LABEL_TO_KEY = {
  "Normal": "normal", "Entrada": "entrada", "Por Reparar": "por-reparar",
  "Manutenção": "sob-manutencao", "Saída": "saida", "Reparado": "reparado",
  "Danificado": "danificados-totalidade", "Backlog": "backlog", "Disponível": "disponivel",
  "Em Uso": "em_uso", "Em Trânsito": "em_transito", "Em Manutenção": "em_manutencao",
  "Perdido": "perdido", "Furtado": "furtado", "Inutilizado": "inutilizado",
  "Destruído": "destruido", "Transferido": "transferido", "Sem Confirmação": "sem_confirmacao",
  "Bloqueado": "bloqueado", "Reservado": "reservado",
};

export default function EquipmentImportDialog({ open, onClose, userCorridor }) {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const fileRef = useRef(null);
  const queryClient = useQueryClient();

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target.result);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        setRows(XLSX.utils.sheet_to_json(ws));
      } catch (err) { toast.error("Erro ao ler ficheiro: " + (err.message || "")); }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const records = rows.map(r => ({
        name: r["Número do Selo"] || r["Modelo"] || `Selo-${Math.random().toString(36).slice(2, 8)}`,
        equipment_number: r["Número do Selo"] || "",
        model: r["Modelo"] || "", seal_type: r["Tipo"] || "", supplier: normalizeManufacturer(r["Fabricante"] || ""),
        corridor: r["Corredor"] || (userCorridor || "Norte"),
        status: STATUS_LABEL_TO_KEY[r["Estado"]] || r["Estado"] || "disponivel",
        current_location: r["Localização"] || "",
        entry_date: r["Data de Registo"] || new Date().toISOString().split("T")[0],
        notes: r["Observação"] || "",
      })).filter(r => r.equipment_number);

      if (records.length === 0) { toast.error("Nenhum registo válido encontrado"); return; }
      await base44.entities.Equipment.bulkCreate(records);
      await queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(`${records.length} selo(s) importado(s)!`);
      handleClose();
    } catch (err) { toast.error("Erro ao importar: " + (err.message || "")); }
    finally { setImporting(false); }
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([{
      "Modelo": "Exemplo", "Tipo": "Granel", "Fabricante": "NUCTECH",
      "Número do Selo": "SEL-001", "Corredor": "Norte", "Estado": "Disponível",
      "Localização": "Armazém A", "Data de Registo": "2026-01-01", "Observação": "Exemplo",
    }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Modelo");
    XLSX.writeFile(wb, "modelo_importacao_selos.xlsx");
  };

  const handleClose = () => {
    setRows([]); setFileName("");
    if (fileRef.current) fileRef.current.value = "";
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Importar Selos do Excel</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="flex gap-2">
            <Button variant="outline" onClick={downloadTemplate}><Download className="w-4 h-4 mr-2" />Baixar Modelo</Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload className="w-4 h-4 mr-2" />Selecionar Ficheiro</Button>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
          </div>
          {fileName && (
            <p className="text-sm text-slate-500 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />{fileName}
            </p>
          )}
          {rows.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">{rows.length} linha(s) encontrada(s)</p>
              <div className="max-h-60 overflow-auto border rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>{Object.keys(rows[0]).map(k => <th key={k} className="p-2 text-left font-semibold text-slate-600">{k}</th>)}</tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 20).map((r, i) => (
                      <tr key={i} className="border-t">
                        {Object.values(r).map((v, j) => <td key={j} className="p-2 text-slate-700">{String(v ?? "")}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > 20 && <p className="text-xs text-slate-400 mt-1">A mostrar primeiras 20 linhas de {rows.length}</p>}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancelar</Button>
          <Button onClick={handleImport} disabled={rows.length === 0 || importing}>
            {importing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
            Importar {rows.length > 0 ? `(${rows.length})` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}