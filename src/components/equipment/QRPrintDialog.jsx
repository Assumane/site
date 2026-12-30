import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { QRCodeSVG } from "qrcode.react";
import { Printer, QrCode, Loader2 } from "lucide-react";
import { toast } from "sonner";

const CORRIDORS = ["Norte", "Centro", "Sul"];
const MANUFACTURERS = ["NUCTECH", "Jointech", "JOINTECH"];
const SEAL_TYPES = ["Granel", "Contentor", "Combustivel", "Master", "Slave"];

export default function QRPrintDialog({ open, onClose, equipment }) {
  const [filterType, setFilterType] = useState("all");
  const [filterCorridor, setFilterCorridor] = useState("all");
  const [filterManufacturer, setFilterManufacturer] = useState("all");
  const gridRef = useRef(null);

  const filtered = equipment.filter(eq => {
    if (filterType !== "all" && eq.seal_type !== filterType) return false;
    if (filterCorridor !== "all" && eq.corridor !== filterCorridor) return false;
    if (filterManufacturer !== "all" && eq.supplier !== filterManufacturer) return false;
    return true;
  });

  const getQrValue = (eq) => eq.qr_code || `SGM-SL-${eq.equipment_number}`;

  const handlePrint = () => {
    const gridEl = gridRef.current;
    if (!gridEl || filtered.length === 0) { toast.error("Nenhum selo para imprimir"); return; }

    const cards = Array.from(gridEl.children).map(card => card.outerHTML).join("");
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <html><head><title>QR Codes - SGM/MECTS</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { text-align: center; margin-bottom: 20px; }
        .qr-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
        .qr-card { border: 2px solid #000; padding: 12px; text-align: center; page-break-inside: avoid; }
        .qr-header { font-weight: bold; font-size: 13px; margin-bottom: 4px; }
        .qr-number { font-size: 15px; font-weight: bold; margin-top: 4px; }
        .qr-code-text { font-size: 10px; color: #666; margin-top: 2px; word-break: break-all; }
        .qr-svg { display: flex; justify-content: center; }
        .qr-svg svg { width: 120px; height: 120px; }
        @media print { .no-print { display: none; } }
      </style></head><body>
      <h1>SGM/MECTS — QR Codes de Selos</h1>
      <p style="text-align:center;">${filtered.length} QR Code(s) — ${new Date().toLocaleDateString("pt-PT")}</p>
      <div class="qr-grid">${cards}</div>
      </body></html>
    `);
    printWindow.document.close();
    setTimeout(() => { printWindow.print(); }, 500);
    toast.success(`Enviando ${filtered.length} QR Code(s) para impressão...`);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-blue-600" />Imprimir QR Codes
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap gap-3 items-end pb-3 border-b border-slate-100">
          <div>
            <Label className="text-xs">Tipo</Label>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos Tipos</SelectItem>
                {SEAL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Fabricante</Label>
            <Select value={filterManufacturer} onValueChange={setFilterManufacturer}>
              <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {MANUFACTURERS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Corredor</Label>
            <Select value={filterCorridor} onValueChange={setFilterCorridor}>
              <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {CORRIDORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="ml-auto text-sm font-bold text-slate-600">
            {filtered.length} QR Code(s) selecionado(s)
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <QrCode className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p>Nenhum selo encontrado com os filtros</p>
            </div>
          ) : (
            <div ref={gridRef} className="grid grid-cols-3 gap-3">
              {filtered.map(eq => {
                const qrValue = getQrValue(eq);
                return (
                  <div key={eq.id} className="qr-card border-2 border-slate-300 rounded-lg p-3 text-center">
                    <div className="qr-header font-bold text-xs text-slate-800">SGM/MECTS</div>
                    <div className="qr-svg flex justify-center my-1">
                      <QRCodeSVG value={qrValue} size={120} level="M" />
                    </div>
                    <div className="qr-number text-sm font-bold text-slate-800">{eq.equipment_number}</div>
                    <div className="qr-code-text text-[10px] text-slate-500 break-all">{qrValue}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handlePrint} disabled={filtered.length === 0} className="bg-blue-600 hover:bg-blue-700">
            <Printer className="w-4 h-4 mr-2" />Imprimir {filtered.length} QR Code(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}