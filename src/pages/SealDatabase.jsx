import { useState, useRef, useCallback, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { 
  Database, Upload, Plus, Search, Download, QrCode, List,
  Loader2, FileSpreadsheet, CheckCircle, AlertTriangle, X, Eye, ScanLine, Pencil, Printer
} from "lucide-react";
import { StepField, StepFormWrapper, stepInputClass, stepSelectTriggerClass } from "@/components/ui/StepForm";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import QRScannerDialog from "@/components/equipment/QRScannerDialog";
import SealHistoryDialog from "@/components/equipment/SealHistoryDialog";
import QRPrintDialog from "@/components/equipment/QRPrintDialog";
import { QRCodeSVG } from "qrcode.react";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { useEditConflict } from "@/hooks/useEditConflict";
import ConflictBanner from "@/components/shared/ConflictBanner";
import { SEAL_MANUFACTURERS, ALL_SEAL_TYPES, validateSealTypeManufacturer, getSealTypesForManufacturer, normalizeManufacturer, normalizeSealType, validateSealNumberUnique } from "@/lib/sealConfig";

const STATUS_COLORS = {
  normal: "bg-slate-100 text-slate-500",
  "por-reparar": "bg-amber-100 text-amber-700",
  entrada: "bg-blue-100 text-blue-700",
  "sob-manutencao": "bg-amber-100 text-amber-700",
  reparado: "bg-emerald-100 text-emerald-700",
  saida: "bg-slate-100 text-slate-700",
  backlog: "bg-orange-100 text-orange-700",
  "danificados-totalidade": "bg-red-100 text-red-700",
};

const CORRIDORS = ["Norte", "Centro", "Sul"];
const SUPPLIERS = SEAL_MANUFACTURERS;
const SEAL_TYPES = ALL_SEAL_TYPES;

// ── Excel Import ─────────────────────────────────────────────────────────────
function ExcelImportDialog({ open, onClose, onImport, existingEquipment }) {
  const [rows, setRows] = useState([]);
  const [errors, setErrors] = useState([]);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef();

  const parseCSV = (text) => {
    const lines = text.trim().split("\n");
    const headers = lines[0].split(/[,;\t]/).map(h => h.trim().replace(/"/g, "").toLowerCase());
    return lines.slice(1).map((line, idx) => {
      const cells = line.split(/[,;\t]/).map(c => c.trim().replace(/"/g, ""));
      const obj = {};
      headers.forEach((h, i) => { obj[h] = cells[i] || ""; });
      obj._rowNum = idx + 2;
      return obj;
    });
  };

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target.result;
        const parsed = parseCSV(text);

        const mapped = parsed.map(r => ({
          model: r["modelo"] || r["model"] || "",
          seal_type: normalizeSealType(r["tipo"] || r["seal_type"] || ""),
          supplier: normalizeManufacturer(r["fabricante"] || r["supplier"] || ""),
          equipment_number: (r["número do selo"] || r["numero do selo"] || r["número"] || r["numero"] || r["equipment_number"] || r["n_selo"] || "").toUpperCase().trim(),
          corridor: r["corredor"] || r["corridor"] || "",
          notes: r["observação"] || r["observacao"] || r["observacoes"] || r["notas"] || r["notes"] || "",
          _rowNum: r._rowNum,
        }));

        const errs = [];
        const seenNumbers = new Set();
        const validRows = [];

        for (const row of mapped) {
          const rowErrors = [];
          if (!row.seal_type) rowErrors.push("Tipo em falta");
          if (!row.supplier) rowErrors.push("Fabricante em falta");
          if (!row.equipment_number) rowErrors.push("Número do Selo em falta");
          if (!row.corridor) rowErrors.push("Corredor em falta");

          if (row.seal_type && row.supplier && !validateSealTypeManufacturer(row.seal_type, row.supplier)) {
            rowErrors.push(`Tipo "${row.seal_type}" não é válido para fabricante "${row.supplier}"`);
          }
          if (row.corridor && !CORRIDORS.includes(row.corridor)) {
            rowErrors.push(`Corredor "${row.corridor}" inválido (use Norte, Centro ou Sul)`);
          }
          if (row.equipment_number && seenNumbers.has(row.equipment_number)) {
            rowErrors.push(`Número "${row.equipment_number}" duplicado no ficheiro`);
          }
          if (row.equipment_number) seenNumbers.add(row.equipment_number);
          if (row.equipment_number && existingEquipment.some(e => (e.equipment_number || "").toUpperCase() === row.equipment_number)) {
            rowErrors.push(`Número "${row.equipment_number}" já existe na base de dados`);
          }

          if (rowErrors.length > 0) {
            errs.push({ row: row._rowNum, number: row.equipment_number || "(vazio)", errors: rowErrors });
          } else {
            validRows.push(row);
          }
        }

        setRows(validRows);
        setErrors(errs);
      } catch {
        toast.error("Erro ao processar ficheiro. Use CSV com separador vírgula ou ponto-e-vírgula.");
      }
    };
    reader.readAsText(file, "UTF-8");
  };

  const handleImport = async () => {
    setImporting(true);
    let success = 0;
    let qrGenerated = 0;
    for (const row of rows) {
      try {
        const qrCode = `SGM-SL-${row.equipment_number}`;
        await base44.entities.Equipment.create({
          model: row.model, seal_type: row.seal_type, supplier: row.supplier,
          equipment_number: row.equipment_number, corridor: row.corridor,
          name: row.equipment_number, notes: row.notes, status: "normal",
          qr_code: qrCode,
        });
        success++;
        qrGenerated++;
      } catch {}
    }
    setImporting(false);
    toast.success(`Importação concluída! ${success} selos importados, ${qrGenerated} QR Codes gerados.`);
    onImport();
    onClose();
    setRows([]); setErrors([]);
  };

  const downloadTemplate = () => {
    const csv = "Modelo,Tipo,Fabricante,Número do Selo,Corredor,Observação\n,Granel,NUCTECH,NT-001,Norte,\n,Master,JOINTECH,JT-001,Centro,";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "template_selos.csv"; a.click();
  };

  return (
    <Dialog open={open} onOpenChange={() => { onClose(); setRows([]); setErrors([]); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            Importar Selos via Excel / CSV
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 flex-1 overflow-y-auto">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
            <p className="font-semibold mb-1">Formato padrão (ordem obrigatória das colunas):</p>
            <p className="text-xs text-blue-600 font-mono">Modelo, Tipo, Fabricante, Número do Selo, Corredor, Observação</p>
            <div className="mt-2 flex items-center gap-3">
              <button onClick={downloadTemplate} className="flex items-center gap-1 text-xs text-blue-700 underline hover:text-blue-900">
                <Download className="w-3.5 h-3.5" /> Descarregar Template
              </button>
            </div>
            <div className="mt-2 text-xs text-blue-600 space-y-0.5">
              <p><strong>NUCTECH:</strong> Granel, Combustivel, Contentor</p>
              <p><strong>JOINTECH:</strong> Master, Slave</p>
            </div>
          </div>

          <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-all" onClick={() => fileRef.current?.click()}>
            <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">Clique para seleccionar ficheiro CSV</p>
            <p className="text-xs text-slate-400 mt-1">Formatos aceitos: CSV (vírgula ou ponto-e-vírgula)</p>
            <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleFile} />
          </div>

          {errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2">
              <p className="text-sm font-semibold text-red-700 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> {errors.length} registo(s) com erro(s) — não serão importados
              </p>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {errors.map((e, i) => (
                  <div key={i} className="text-xs text-red-600 bg-red-100/50 rounded-lg px-2 py-1.5">
                    <span className="font-semibold">Linha {e.row}</span> {e.number !== "(vazio)" && <span className="font-mono">({e.number})</span>}: {e.errors.join("; ")}
                  </div>
                ))}
              </div>
            </div>
          )}

          {rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-500" /> {rows.length} selo(s) válido(s) pronto(s) para importar
                </p>
                <button onClick={() => { setRows([]); setErrors([]); }} className="text-xs text-red-500 hover:text-red-700">Limpar</button>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {rows.map((r, i) => (
                  <div key={i} className="flex items-center gap-3 bg-slate-50 rounded-lg px-3 py-2 text-xs">
                    <span className="font-mono font-bold text-slate-800 w-24 truncate">{r.equipment_number}</span>
                    <Badge className="bg-blue-100 text-blue-700 text-xs">{r.seal_type}</Badge>
                    <Badge className="bg-purple-100 text-purple-700 text-xs">{r.supplier}</Badge>
                    <Badge className="bg-slate-100 text-slate-600 text-xs">{r.corridor}</Badge>
                    {r.model && <span className="text-slate-500">{r.model}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t">
          <Button variant="outline" onClick={() => { onClose(); setRows([]); setErrors([]); }}>Cancelar</Button>
          <Button onClick={handleImport} disabled={rows.length === 0 || importing} className="bg-emerald-600 hover:bg-emerald-700">
            {importing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
            {importing ? "A importar..." : `Importar ${rows.length} Selo(s)`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── QR View Dialog ────────────────────────────────────────────────────────────
function QRViewDialog({ equipment: eq, open, onClose }) {
  const qrRef = useRef(null);
  if (!eq) return null;
  const qrData = eq.qr_code || `SGM-SL-${eq.equipment_number}`;

  const handleDownload = () => {
    const svgEl = qrRef.current?.querySelector("svg");
    if (!svgEl) { toast.error("Erro ao gerar QR Code"); return; }
    // Clone and add white background for printing
    const clone = svgEl.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("width", "100%"); rect.setAttribute("height", "100%"); rect.setAttribute("fill", "white");
    clone.insertBefore(rect, clone.firstChild);
    const blob = new Blob([clone.outerHTML], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `QR_${eq.equipment_number}.svg`; a.click();
    URL.revokeObjectURL(url);
    toast.success("QR Code descarregado!");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-xs text-center">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-center gap-2">
            <QrCode className="w-5 h-5 text-blue-600" />QR Code — {eq.equipment_number}
          </DialogTitle>
        </DialogHeader>
        <div ref={qrRef} className="flex justify-center p-4 bg-white rounded-xl mx-auto" style={{ width: "fit-content" }}>
          <QRCodeSVG value={qrData} size={200} level="H" includeMargin />
        </div>
        <p className="text-xs text-slate-600 font-semibold mt-1">{eq.equipment_number}</p>
        {eq.qr_code && <p className="text-xs text-blue-600 font-mono font-bold mt-0.5">{eq.qr_code}</p>}
        <p className="text-xs text-slate-400">{eq.seal_type} · {eq.corridor} · {eq.supplier}</p>
        <Button className="w-full mt-2" onClick={handleDownload}>
          <Download className="w-4 h-4 mr-2" />Descarregar QR Code (SVG)
        </Button>
      </DialogContent>
    </Dialog>
  );
}

// ── Quick Add Form ────────────────────────────────────────────────────────────
function QuickAddDialog({ open, onClose, onSubmit, isLoading, existingEquipment }) {
  const FIELDS = [
    { key: "model", label: "Modelo", type: "text", placeholder: "Ex: NUCTECH 3000 (opcional)" },
    { key: "supplier", label: "Fabricante", type: "select", options: SUPPLIERS, required: true },
    { key: "seal_type", label: "Tipo", type: "select_dynamic", required: true },
    { key: "equipment_number", label: "Número do Selo", type: "text", placeholder: "NT-001 ou JT-0042", required: true },
    { key: "corridor", label: "Corredor", type: "select", options: CORRIDORS, required: true },
    { key: "notes", label: "Observação", type: "text", placeholder: "Opcional" },
  ];

  const [data, setData] = useState({
    model: "", equipment_number: "", corridor: "", seal_type: "",
    supplier: "NUCTECH", notes: "", status: "normal"
  });
  const [hasQR, setHasQR] = useState(null); // null | "yes" | "no"
  const [qrCode, setQrCode] = useState("");
  const [qrError, setQrError] = useState("");
  const [qrCaptured, setQrCaptured] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setData({ model: "", equipment_number: "", corridor: "", seal_type: "", supplier: "NUCTECH", notes: "", status: "normal" });
      setHasQR(null);
      setQrCode("");
      setQrError("");
      setQrCaptured(false);
      setErrors({});
    }
  }, [open]);

  const set = (k, v) => {
    setData(d => {
      const updated = { ...d, [k]: v };
      if (k === "supplier" && d.seal_type && !validateSealTypeManufacturer(d.seal_type, v)) {
        updated.seal_type = "";
      }
      return updated;
    });
    setErrors(prev => { const n = { ...prev }; delete n[k]; return n; });
  };

  const isVisible = (idx) => {
    if (idx === 0) return true;
    for (let i = 0; i < idx; i++) {
      if (FIELDS[i].required && !data[FIELDS[i].key]) return false;
    }
    return true;
  };

  const handleQRScan = (raw) => {
    const trimmed = raw.trim();
    setQrCode(trimmed);
    setQrCaptured(true);
    setQrError("");
    setScannerOpen(false);
    // Verificar duplicação imediatamente
    if (existingEquipment.some(e => (e.qr_code || "").toUpperCase() === trimmed.toUpperCase())) {
      setQrError("⚠️ Este QR Code já está associado a outro selo. Verifique o cadastro.");
      setQrCaptured(false);
    }
  };

  const handleQRManual = (val) => {
    setQrCode(val);
    setQrCaptured(false);
    setQrError("");
    if (val.trim() && existingEquipment.some(e => (e.qr_code || "").toUpperCase() === val.trim().toUpperCase())) {
      setQrError("⚠️ Este QR Code já está associado a outro selo. Verifique o cadastro.");
    }
  };

  const handleValidate = (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!data.supplier) newErrors.supplier = "Fabricante é obrigatório";
    if (!data.seal_type) newErrors.seal_type = "Tipo é obrigatório";
    if (!data.equipment_number) newErrors.equipment_number = "Número do Selo é obrigatório";
    if (!data.corridor) newErrors.corridor = "Corredor é obrigatório";
    if (hasQR === null) newErrors.hasQR = "Indique se o selo possui QR Code";

    if (!validateSealTypeManufacturer(data.seal_type, data.supplier) && data.seal_type) {
      newErrors.seal_type = `Tipo "${data.seal_type}" não é válido para "${data.supplier}"`;
    }
    if (existingEquipment && data.equipment_number && !validateSealNumberUnique(data.equipment_number, existingEquipment)) {
      newErrors.equipment_number = `Número "${data.equipment_number}" já existe`;
    }

    // QR validation
    let finalQrCode = "";
    if (hasQR === "yes") {
      if (!qrCode.trim()) {
        newErrors.qrCode = "Leia ou insira o QR Code";
      } else if (existingEquipment.some(e => (e.qr_code || "").toUpperCase() === qrCode.trim().toUpperCase())) {
        newErrors.qrCode = "Este QR Code já está associado a outro selo. Verifique o cadastro.";
      } else {
        finalQrCode = qrCode.trim();
      }
    } else if (hasQR === "no") {
      finalQrCode = `SGM-SL-${data.equipment_number.trim()}`;
      if (existingEquipment.some(e => (e.qr_code || "").toUpperCase() === finalQrCode.toUpperCase())) {
        newErrors.qrCode = "QR Code gerado já existe. Contacte o administrador.";
      }
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      toast.error("Corrija os campos assinalados antes de continuar.");
      return;
    }

    onSubmit({
      model: data.model?.trim() || "",
      equipment_number: data.equipment_number.trim(),
      name: data.equipment_number.trim(),
      corridor: data.corridor, seal_type: data.seal_type,
      supplier: data.supplier, notes: data.notes || "", status: "normal",
      qr_code: finalQrCode,
    });
  };

  const filledCount = FIELDS.filter(f => data[f.key]).length;
  const progress = Math.round((filledCount / FIELDS.length) * 100);
  const canSubmit = !!data.supplier && !!data.seal_type && !!data.equipment_number && !!data.corridor && !!hasQR;

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-lg max-h-[92vh] p-0 overflow-hidden flex flex-col bg-slate-50">
          <DialogHeader className="px-6 pt-6 pb-3 flex-shrink-0">
            <DialogTitle className="flex items-center gap-2 text-slate-800">
              <Plus className="w-5 h-5 text-blue-600" />Cadastro de Selo
            </DialogTitle>
          </DialogHeader>

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto px-6 pb-2">
            <StepFormWrapper progress={progress} fieldsDone={filledCount} fieldsTotal={FIELDS.length}>
              <form onSubmit={handleValidate} className="space-y-3">
                {FIELDS.map((field, idx) => {
                  if (!isVisible(idx)) return null;
                  const isDone = !!data[field.key];
                  const err = errors[field.key];
                  return (
                    <StepField key={field.key} label={field.label} required={field.required} visible filled={isDone}>
                      {field.type === "select" ? (
                        <Select value={data[field.key] || ""} onValueChange={v => set(field.key, v)}>
                          <SelectTrigger className={cn(stepSelectTriggerClass(isDone), err && "border-red-400")}>
                            <SelectValue placeholder={`Seleccionar ${field.label}`} />
                          </SelectTrigger>
                          <SelectContent>
                            {field.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : field.type === "select_dynamic" ? (
                        <Select value={data[field.key] || ""} onValueChange={v => set(field.key, v)}>
                          <SelectTrigger className={cn(stepSelectTriggerClass(isDone), err && "border-red-400")}>
                            <SelectValue placeholder="Seleccionar Tipo" />
                          </SelectTrigger>
                          <SelectContent>
                            {getSealTypesForManufacturer(data.supplier).map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input value={data[field.key]} onChange={e => set(field.key, e.target.value)}
                          placeholder={field.placeholder} autoFocus={!isDone}
                          className={cn(stepInputClass(isDone), err && "border-red-400")} />
                      )}
                      {err && <p className="text-red-500 text-xs mt-1">⚠️ {err}</p>}
                    </StepField>
                  );
                })}

                {/* QR Code Section */}
                <div className="border-t border-slate-200 pt-3 mt-3 space-y-2">
                  <p className="text-sm font-bold text-slate-700">
                    Este selo possui QR Code? {errors.hasQR && <span className="text-red-500 text-xs">⚠️ {errors.hasQR}</span>}
                  </p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setHasQR("yes"); setQrError(""); setErrors(p => { const n = { ...p }; delete n.hasQR; return n; }); }}
                      className={cn("flex-1 py-2.5 rounded-lg text-sm font-medium border-2 transition-all",
                        hasQR === "yes" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500 hover:border-slate-300")}>
                      SIM
                    </button>
                    <button type="button" onClick={() => { setHasQR("no"); setQrCode(""); setQrCaptured(false); setQrError(""); setErrors(p => { const n = { ...p }; delete n.hasQR; delete n.qrCode; return n; }); }}
                      className={cn("flex-1 py-2.5 rounded-lg text-sm font-medium border-2 transition-all",
                        hasQR === "no" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500 hover:border-slate-300")}>
                      NÃO
                    </button>
                  </div>

                  {/* SIM — ler QR Code */}
                  {hasQR === "yes" && (
                    <div className="space-y-2">
                      {qrCaptured && !qrError ? (
                        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                          <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-emerald-700">QR Code capturado ✓</p>
                            <p className="text-xs text-emerald-600 font-mono truncate">{qrCode}</p>
                          </div>
                          <button type="button" onClick={() => { setQrCode(""); setQrCaptured(false); setScannerOpen(true); }}
                            className="text-xs text-blue-600 hover:underline whitespace-nowrap">Repetir leitura</button>
                        </div>
                      ) : (
                        <>
                          <button type="button" onClick={() => setScannerOpen(true)}
                            className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors">
                            <ScanLine className="w-5 h-5" />📷 Ler QR Code
                          </button>
                          <div className="relative">
                            <Input value={qrCode} onChange={e => handleQRManual(e.target.value)}
                              placeholder="Ou inserir código manualmente" className="text-sm pr-24" />
                            <button type="button" onClick={() => setScannerOpen(true)}
                              className="absolute right-1 top-1/2 -translate-y-1/2 px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded font-medium hover:bg-blue-200">
                              📷 Ler
                            </button>
                          </div>
                        </>
                      )}
                      {qrError && <p className="text-red-500 text-xs flex items-start gap-1">⚠️ {qrError}</p>}
                      {errors.qrCode && <p className="text-red-500 text-xs">⚠️ {errors.qrCode}</p>}
                    </div>
                  )}

                  {/* NÃO — gerar QR Code */}
                  {hasQR === "no" && data.equipment_number && (
                    <div className="flex items-center gap-3 bg-blue-50 rounded-lg p-3 border border-blue-100">
                      <div className="bg-white p-1.5 rounded-lg">
                        <QRCodeSVG value={`SGM-SL-${data.equipment_number}`} size={80} level="M" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">QR Code gerado automaticamente:</p>
                        <p className="text-sm font-bold text-blue-700 font-mono">SGM-SL-{data.equipment_number}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">Será associado ao selo ao guardar</p>
                      </div>
                    </div>
                  )}
                </div>
              </form>
            </StepFormWrapper>
          </div>

          {/* Fixed footer — always visible */}
          <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-white flex-shrink-0">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="button" onClick={handleValidate} disabled={isLoading || !canSubmit}
              className="bg-blue-600 hover:bg-blue-700">
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Validar Cadastro
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <QRScannerDialog open={scannerOpen} onClose={() => setScannerOpen(false)} onScan={handleQRScan} />
    </>
  );
}

// ── Edit Dialog ───────────────────────────────────────────────────────────────
const EDIT_FIELDS = [
  { key: "model", label: "Modelo", type: "text" },
  { key: "supplier", label: "Fabricante", type: "select", options: SUPPLIERS, required: true },
  { key: "seal_type", label: "Tipo", type: "select_dynamic", required: true },
  { key: "equipment_number", label: "Número do Selo", type: "text", required: true },
  { key: "corridor", label: "Corredor", type: "select", options: CORRIDORS },
  { key: "status", label: "Estado", type: "select", options: [
    { value: "normal", label: "Normal" },
    { value: "entrada", label: "Entrada" },
    { value: "por-reparar", label: "Por Reparar" },
    { value: "sob-manutencao", label: "Sob Manutenção" },
    { value: "reparado", label: "Reparado" },
    { value: "saida", label: "Saída" },
    { value: "backlog", label: "Backlog" },
    { value: "danificados-totalidade", label: "Danificado na Totalidade" },
  ]},
  { key: "rr", label: "RR (Referência de Reparação)", type: "text" },
  { key: "notes", label: "Observações", type: "text" },
];

function EditSealDialog({ equipment: eq, open, onClose, onSave, isSaving }) {
  const [data, setData] = useState({});
  useEffect(() => { if (eq) setData({ ...eq }); }, [eq]);

  const { conflict, clearConflict } = useEditConflict(
    "Equipment", eq?.id, eq?.updated_date, !!open
  );

  if (!eq) return null;
  const set = (k, v) => setData(d => {
    const updated = { ...d, [k]: v };
    if (k === "supplier" && d.seal_type && !validateSealTypeManufacturer(d.seal_type, v)) {
      updated.seal_type = "";
    }
    return updated;
  });
  const handleSubmit = (e) => {
    e.preventDefault();
    if (conflict) {
      toast.error("Este registo foi alterado por outro utilizador. Verifique as alterações antes de guardar.");
      return;
    }
    if (data.seal_type && data.supplier && !validateSealTypeManufacturer(data.seal_type, data.supplier)) {
      toast.error(`Tipo "${data.seal_type}" não é válido para fabricante "${data.supplier}"`); return;
    }
    onSave(data);
  };

  const filledCount = EDIT_FIELDS.filter(f => data[f.key]).length;
  const progress = Math.round((filledCount / EDIT_FIELDS.length) * 100);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-slate-50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <Pencil className="w-4 h-4 text-blue-600" />Editar Selo — <span className="font-mono">{eq.equipment_number}</span>
          </DialogTitle>
        </DialogHeader>
        {conflict && (
          <ConflictBanner
            message="Este registo foi alterado por outro utilizador. Verifique as alterações antes de guardar."
            onDismiss={clearConflict}
          />
        )}
        <StepFormWrapper progress={progress} fieldsDone={filledCount} fieldsTotal={EDIT_FIELDS.length}>
          <form onSubmit={handleSubmit} className="space-y-3">
            {EDIT_FIELDS.map(field => {
              const isDone = !!data[field.key];
              const opts = field.options || [];
              return (
                <StepField key={field.key} label={field.label} required={field.required} visible filled={isDone}>
                  {field.type === "select" ? (
                    <Select value={data[field.key] || ""} onValueChange={v => set(field.key, v)}>
                      <SelectTrigger className={stepSelectTriggerClass(isDone)}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {opts.map(o => typeof o === "string"
                          ? <SelectItem key={o} value={o}>{o}</SelectItem>
                          : <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  ) : field.type === "select_dynamic" ? (
                    <Select value={data[field.key] || ""} onValueChange={v => set(field.key, v)}>
                      <SelectTrigger className={stepSelectTriggerClass(isDone)}><SelectValue placeholder="Seleccionar Tipo" /></SelectTrigger>
                      <SelectContent>
                        {getSealTypesForManufacturer(data.supplier).map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input value={data[field.key] || ""} onChange={e => set(field.key, e.target.value)} className={stepInputClass(isDone)} />
                  )}
                </StepField>
              );
            })}
            <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={isSaving} className="bg-blue-600 hover:bg-blue-700">
                {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Guardar Alterações
              </Button>
            </div>
          </form>
        </StepFormWrapper>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function SealDatabase() {
  const [activeTab, setActiveTab] = useState("database");
  const [search, setSearch] = useState("");
  const [corridorFilter, setCorridorFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [importOpen, setImportOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [qrView, setQrView] = useState(null);
  const [historyView, setHistoryView] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);
  const isAdmin = currentUser?.role === "admin";

  const { data: equipment = [], isLoading } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list("-created_date"),
  });
  useRealtimeSync("Equipment", ["equipment"]);
  const { data: parts = [] } = useQuery({ queryKey: ["parts"], queryFn: () => base44.entities.Part.list() });
  const { data: movements = [] } = useQuery({ queryKey: ["partMovements"], queryFn: () => base44.entities.PartMovement.list("-date") });

  const createMutation = useMutation({
    mutationFn: (d) => base44.entities.Equipment.create(d),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      setAddOpen(false);
      toast.success("Registo efetuado com sucesso! O selo foi adicionado à base de dados.");
    },
    onError: (err) => {
      toast.error(`Erro ao gravar: ${err?.message || "Falha ao guardar na base de dados. Verifique os campos e tente novamente."}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Equipment.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      setEditTarget(null);
      toast.success("Selo actualizado com sucesso!");
    },
    onError: (err) => {
      toast.error(`Erro ao actualizar: ${err?.message || "Falha ao guardar alterações. Tente novamente."}`);
    },
  });

  const handleQRScan = (raw) => {
    setScanOpen(false);
    try {
      const parsed = JSON.parse(raw);
      const found = equipment.find(e => e.id === parsed.id || e.equipment_number === parsed.num);
      if (found) { setHistoryView(found); return; }
    } catch {}
    const found = equipment.find(e => e.equipment_number === raw.trim() || e.qr_code === raw.trim());
    if (found) setHistoryView(found);
    else toast.error(`Selo "${raw}" não encontrado`);
  };

  const filtered = equipment.filter(eq => {
    const s = search.toLowerCase();
    const matchSearch = !s || eq.equipment_number?.toLowerCase().includes(s) || eq.name?.toLowerCase().includes(s) || eq.rr?.toLowerCase().includes(s);
    const matchCorridor = corridorFilter === "all" || eq.corridor === corridorFilter;
    const matchType = typeFilter === "all" || eq.seal_type === typeFilter;
    const matchStatus = statusFilter === "all" || eq.status === statusFilter;
    return matchSearch && matchCorridor && matchType && matchStatus;
  });

  const stats = {
    total: equipment.length,
    byType: SEAL_TYPES.reduce((a, t) => ({ ...a, [t]: equipment.filter(e => e.seal_type === t).length }), {}),
    byCorridor: CORRIDORS.reduce((a, c) => ({ ...a, [c]: equipment.filter(e => e.corridor === c).length }), {}),
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2">
              <Database className="w-6 h-6 text-blue-400" />Banco de Dados de Selos
            </h1>
            <p className="text-slate-300 text-sm mt-1">{equipment.length} selos registados no sistema</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button onClick={() => setScanOpen(true)} variant="outline" className="bg-purple-600/20 border-purple-400/40 text-purple-100 hover:bg-purple-600/30">
              <ScanLine className="w-4 h-4 mr-1.5" />Ler QR Code
            </Button>
            <Button onClick={() => setPrintOpen(true)} variant="outline" className="bg-purple-600/20 border-purple-400/40 text-purple-100 hover:bg-purple-600/30">
              <Printer className="w-4 h-4 mr-1.5" />Imprimir QR Codes
            </Button>
            {isAdmin && (
              <Button onClick={() => setImportOpen(true)} variant="outline" className="bg-emerald-600/20 border-emerald-400/40 text-emerald-100 hover:bg-emerald-600/30">
                <FileSpreadsheet className="w-4 h-4 mr-1.5" />Importar Excel
              </Button>
            )}
            <Button onClick={() => setAddOpen(true)} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-1.5" />Novo Selo
            </Button>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100">
            <p className="text-2xl font-bold text-slate-800">{stats.total}</p>
            <p className="text-xs text-slate-500 mt-0.5">Total Selos</p>
          </div>
          {ALL_SEAL_TYPES.map(t => (
            <div key={t} className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100">
              <p className="text-2xl font-bold text-slate-800">{stats.byType[t]}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t}</p>
            </div>
          ))}
        </div>

        {/* Corridor stats */}
        <div className="grid grid-cols-3 gap-3">
          {CORRIDORS.map(c => (
            <div key={c} className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
              <div className={cn("w-3 h-3 rounded-full flex-shrink-0", c === "Norte" ? "bg-blue-500" : c === "Centro" ? "bg-purple-500" : "bg-orange-500")} />
              <div>
                <p className="text-lg font-bold text-slate-800">{stats.byCorridor[c]}</p>
                <p className="text-xs text-slate-500">Corredor {c}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="bg-white/90 rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="flex border-b border-slate-200">
            <button
              onClick={() => setActiveTab("database")}
              className={cn(
                "flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors border-b-2",
                activeTab === "database"
                  ? "border-blue-600 text-blue-700 bg-blue-50/60"
                  : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
              )}
            >
              <Database className="w-4 h-4" />Base de Dados
            </button>
            <button
              onClick={() => setActiveTab("list")}
              className={cn(
                "flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors border-b-2",
                activeTab === "list"
                  ? "border-blue-600 text-blue-700 bg-blue-50/60"
                  : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
              )}
            >
              <List className="w-4 h-4" />Selos Registados
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold">{equipment.length}</span>
            </button>
          </div>

          {/* Filters (shared between tabs) */}
          <div className="p-4 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input placeholder="Buscar por número, nome ou RR..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
              </div>
              <Select value={corridorFilter} onValueChange={setCorridorFilter}>
                <SelectTrigger className="w-36"><SelectValue placeholder="Corredor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos Corredores</SelectItem>
                  {CORRIDORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-36"><SelectValue placeholder="Tipo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos Tipos</SelectItem>
                  {SEAL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos Status</SelectItem>
                                      <SelectItem value="normal">Normal</SelectItem>
                                      <SelectItem value="por-reparar">Por Reparar</SelectItem>
                                      <SelectItem value="entrada">Entrada</SelectItem>
                  <SelectItem value="sob-manutencao">Sob Manutenção</SelectItem>
                  <SelectItem value="reparado">Reparado</SelectItem>
                  <SelectItem value="saida">Saída</SelectItem>
                  <SelectItem value="backlog">Backlog</SelectItem>
                  <SelectItem value="danificados-totalidade">Danificados</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-slate-400 mt-2">{filtered.length} resultado(s)</p>
          </div>

          {/* Tab content */}
          {isLoading ? (
            <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
          ) : activeTab === "database" ? (
            /* ── Vista Base de Dados (original) ── */
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th className="text-left">Número</th>
                    <th className="text-left">Nome</th>
                    <th className="text-left">Tipo</th>
                    <th className="text-left">Corredor</th>
                    <th className="text-left">Fabricante</th>
                    <th className="text-left">Status</th>
                    <th className="text-left">Acções</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-16 text-slate-400">Nenhum selo encontrado</td></tr>
                  ) : filtered.map(eq => (
                    <tr key={eq.id}>
                      <td className="font-mono font-semibold text-slate-800">{eq.equipment_number}</td>
                      <td className="text-slate-700">{eq.name || "—"}</td>
                      <td><Badge className="text-xs bg-blue-100 text-blue-700">{eq.seal_type}</Badge></td>
                      <td><Badge className="text-xs bg-slate-100 text-slate-600">{eq.corridor || "—"}</Badge></td>
                      <td className="text-slate-600 text-xs">{eq.supplier || "—"}</td>
                      <td>
                        <Badge className={cn("text-xs", STATUS_COLORS[eq.status] || "bg-slate-100 text-slate-600")}>
                          {eq.status}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button onClick={() => setHistoryView(eq)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors" title="Ver histórico">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button onClick={() => setQrView(eq)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-purple-600 transition-colors" title="QR Code">
                            <QrCode className="w-4 h-4" />
                          </button>
                          <button onClick={() => setEditTarget(eq)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-emerald-600 transition-colors" title="Editar">
                            <Pencil className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            /* ── Vista Selos Registados (nova aba) ── */
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th className="text-left">Número</th>
                    <th className="text-left">RR</th>
                    <th className="text-left">Nome / Descrição</th>
                    <th className="text-left">Tipo</th>
                    <th className="text-left">Corredor</th>
                    <th className="text-left">Fabricante</th>
                    <th className="text-left">Estado</th>
                    <th className="text-left">Data de Registo</th>
                    <th className="text-left">Acções</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={9} className="text-center py-16 text-slate-400">Nenhum selo encontrado</td></tr>
                  ) : filtered.map(eq => (
                    <tr key={eq.id}>
                      <td className="font-mono font-bold text-slate-900">{eq.equipment_number}</td>
                      <td>
                        {eq.rr
                          ? <Badge className="text-xs bg-amber-100 text-amber-700 font-mono">{eq.rr}</Badge>
                          : <span className="text-xs text-slate-400 italic">—</span>
                        }
                      </td>
                      <td className="text-slate-700 max-w-[180px] truncate">{eq.name || "—"}</td>
                      <td><Badge className="text-xs bg-blue-100 text-blue-700">{eq.seal_type || "—"}</Badge></td>
                      <td>
                        <Badge className={cn("text-xs",
                          eq.corridor === "Norte" ? "bg-blue-100 text-blue-700" :
                          eq.corridor === "Centro" ? "bg-purple-100 text-purple-700" :
                          eq.corridor === "Sul" ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-600"
                        )}>{eq.corridor || "—"}</Badge>
                      </td>
                      <td className="text-slate-600 text-xs">{eq.supplier || "—"}</td>
                      <td>
                        <Badge className={cn("text-xs", STATUS_COLORS[eq.status] || "bg-slate-100 text-slate-600")}>
                          {eq.status || "—"}
                        </Badge>
                      </td>
                      <td className="text-slate-500 text-xs whitespace-nowrap">
                        {eq.created_date ? new Date(eq.created_date).toLocaleDateString("pt-PT") : "—"}
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button onClick={() => setHistoryView(eq)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors" title="Ver histórico">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button onClick={() => setQrView(eq)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-purple-600 transition-colors" title="QR Code">
                            <QrCode className="w-4 h-4" />
                          </button>
                          <button onClick={() => setEditTarget(eq)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-emerald-600 transition-colors" title="Editar (inclui campo RR)">
                            <Pencil className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ExcelImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImport={() => queryClient.invalidateQueries({ queryKey: ["equipment"] })} existingEquipment={equipment} />
      <QuickAddDialog open={addOpen} onClose={() => setAddOpen(false)} onSubmit={(d) => createMutation.mutate(d)} isLoading={createMutation.isPending} existingEquipment={equipment} />
      <QRScannerDialog open={scanOpen} onClose={() => setScanOpen(false)} onScan={handleQRScan} />
      {qrView && <QRViewDialog equipment={qrView} open={!!qrView} onClose={() => setQrView(null)} />}
      {historyView && (
        <SealHistoryDialog open={!!historyView} onClose={() => setHistoryView(null)} equipment={historyView} movements={movements} parts={parts} />
      )}
      <EditSealDialog
        equipment={editTarget}
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        onSave={(d) => updateMutation.mutate({ id: editTarget.id, data: d })}
        isSaving={updateMutation.isPending}
      />
      <QRPrintDialog open={printOpen} onClose={() => setPrintOpen(false)} equipment={equipment} />
    </div>
  );
}