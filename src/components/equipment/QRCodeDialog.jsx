import { useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QRCodeSVG } from "qrcode.react";
import { Download, Printer, Package, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { escapeHtml } from "@/lib/escapeHtml";

const sealColors = {
  Granel:      "bg-amber-100 text-amber-700",
  Contentor:   "bg-blue-100 text-blue-700",
  Combustivel: "bg-red-100 text-red-700",
};

export default function QRCodeDialog({ open, onClose, equipment }) {
  const printRef = useRef(null);

  if (!equipment) return null;

  const qrValue = JSON.stringify({
    id: equipment.id,
    num: equipment.equipment_number,
    type: equipment.seal_type,
    corridor: equipment.corridor,
    status: equipment.status,
    url: `${window.location.origin}/Equipment?q=${equipment.equipment_number}`,
  });

  const handlePrint = () => {
    const content = printRef.current?.innerHTML;
    if (!content) return;
    const win = window.open("", "_blank");
    win.document.write(`<!DOCTYPE html><html><head><title>QR Code — ${escapeHtml(equipment.equipment_number)}</title>
      <style>
        body { font-family: Arial, sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; background:#fff; }
        .card { text-align:center; border:2px solid #e2e8f0; border-radius:16px; padding:32px; max-width:300px; }
        .title { font-size:22px; font-weight:900; color:#1e40af; margin-bottom:4px; }
        .sub { font-size:11px; color:#64748b; margin-bottom:20px; }
        .num { font-size:18px; font-weight:800; font-family:monospace; color:#1e293b; margin-top:16px; }
        .meta { font-size:12px; color:#64748b; margin-top:4px; }
        @media print { body { margin:0; } }
      </style></head><body>
      <div class="card">
        <div class="title">SIGMA-MECTS</div>
        <div class="sub">Sistema de Gestão de Manutenção</div>
        ${content}
        <div class="num">${escapeHtml(equipment.equipment_number)}</div>
        <div class="meta">${escapeHtml(equipment.seal_type || "")} · ${escapeHtml(equipment.corridor || "")}</div>
      </div>
      </body></html>`);
    win.document.close();
    setTimeout(() => { win.print(); win.close(); }, 500);
  };

  const handleDownload = () => {
    const svg = printRef.current?.querySelector("svg");
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgData], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `QR_${equipment.equipment_number}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-5 h-5 text-blue-600" />QR Code do Selo
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          {/* QR Card */}
          <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 text-center shadow-sm">
            <p className="text-sm font-bold text-blue-700 mb-1">MECTS</p>
            <p className="text-xs text-slate-400 mb-4">Gestão de Manutenção</p>
            <div ref={printRef}>
              <QRCodeSVG
                value={qrValue}
                size={180}
                level="M"
                includeMargin={false}
                fgColor="#1e293b"
              />
            </div>
            <p className="text-base font-bold font-mono text-slate-900 mt-3">{equipment.equipment_number}</p>
            <div className="flex justify-center gap-1.5 mt-2 flex-wrap">
              {equipment.seal_type && (
                <Badge className={cn("text-xs", sealColors[equipment.seal_type] || "bg-slate-100")}>{equipment.seal_type}</Badge>
              )}
              {equipment.corridor && (
                <Badge className="text-xs bg-blue-100 text-blue-700">
                  <MapPin className="w-3 h-3 mr-0.5" />{equipment.corridor}
                </Badge>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-400 text-center">
            Aponte a câmara para aceder ao histórico completo deste selo
          </p>

          <div className="flex gap-2 w-full">
            <Button variant="outline" className="flex-1" onClick={handleDownload}>
              <Download className="w-4 h-4 mr-2" />SVG
            </Button>
            <Button className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={handlePrint}>
              <Printer className="w-4 h-4 mr-2" />Imprimir
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}