import { useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { QRCodeCanvas } from "qrcode.react";
import { Printer, Download, QrCode } from "lucide-react";
import { escapeHtml } from "@/lib/escapeHtml";

export default function CabinQRDialog({ cabin, open, onClose }) {
  const qrRef = useRef(null);
  if (!cabin) return null;

  const qrValue = cabin.qr_code || cabin.code || cabin.id;

  const getQRDataUrl = () => {
    const canvas = qrRef.current?.querySelector("canvas");
    return canvas?.toDataURL("image/png") || "";
  };

  const handlePrint = () => {
    const dataUrl = getQRDataUrl();
    const win = window.open("", "_blank", "width=420,height=640");
    win.document.write(`<html><head><title>SIGMA - QR Code Cabine</title>
      <style>
        @page { margin: 10mm; }
        body { font-family: Arial, sans-serif; display: flex; justify-content: center; padding: 20px; }
        .label { width: 300px; text-align: center; border: 3px solid #1e3a8a; border-radius: 16px; padding: 24px; }
        .header { color: #1e3a8a; }
        .header h1 { font-size: 32px; margin: 0; font-weight: bold; letter-spacing: 3px; }
        .header h2 { font-size: 13px; margin: 4px 0; font-weight: bold; }
        .header h3 { font-size: 11px; margin: 4px 0 0; font-weight: bold; }
        .info { text-align: left; margin: 16px 0; font-size: 12px; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; padding: 12px 0; }
        .info p { margin: 5px 0; }
        .qr { margin: 16px 0; display: flex; justify-content: center; }
        .qr img { width: 200px; height: 200px; }
        .scan { font-size: 11px; font-style: italic; color: #64748b; margin-top: 12px; }
      </style></head><body>
      <div class="label">
        <div class="header"><h1>SIGMA</h1><h2>GESTÃO DE CABINES</h2><h3>QR CODE</h3></div>
        <div class="info">
          <p><strong>ID da Cabine:</strong> ${escapeHtml(cabin.code || "")}</p>
          <p><strong>Número:</strong> ${escapeHtml(cabin.name || "")}</p>
          <p><strong>Localização:</strong> ${escapeHtml(cabin.location || cabin.terminal || "")}</p>
        </div>
        <div class="qr">${dataUrl ? `<img src="${dataUrl}" />` : "<p>QR não disponível</p>"}</div>
        <p class="scan">"Digitalizar para consultar a cabine"</p>
      </div>
      </body></html>`);
    win.document.close();
    setTimeout(() => { win.focus(); win.print(); }, 500);
  };

  const handleDownload = () => {
    const dataUrl = getQRDataUrl();
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `QR_${cabin.code || cabin.id}.png`;
    a.click();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-blue-600" />QR Code da Cabine
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-4">
          <div ref={qrRef} className="bg-white p-4 rounded-xl border-2 border-slate-200">
            <QRCodeCanvas value={qrValue} size={180} includeMargin={true} />
          </div>
          <div className="text-center space-y-0.5">
            <p className="text-sm font-bold text-slate-800">{cabin.name}</p>
            <p className="text-xs text-slate-500">{cabin.code}</p>
            <p className="text-xs text-slate-400">{cabin.location || cabin.terminal || ""}</p>
          </div>
          <div className="flex gap-2 w-full">
            <Button onClick={handlePrint} className="flex-1 bg-blue-600 hover:bg-blue-700"><Printer className="w-4 h-4 mr-2" />Imprimir</Button>
            <Button onClick={handleDownload} variant="outline" className="flex-1"><Download className="w-4 h-4 mr-2" />Baixar</Button>
          </div>
          <p className="text-[10px] text-slate-400 text-center">O QR Code é permanente e não muda ao reimprimir.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}