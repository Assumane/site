import { useState, useEffect, useRef } from "react";
import { Search, X, Loader2, AlertCircle, Camera, ScanLine, Keyboard } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

/**
 * QRScannerDialog — Consulta de Cabine por QR Code.
 * Suporta leitura por câmara (jsQR) e introdução manual.
 * Consulta directamente a Base de Cabines (não usa cache).
 * Não cria cabines durante a consulta.
 */
export default function QRScannerDialog({ open, onClose, onFoundCabin }) {
  const [mode, setMode] = useState("camera"); // camera | manual
  const [searchValue, setSearchValue] = useState("");
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const [camStatus, setCamStatus] = useState("idle"); // idle | loading | scanning | error
  const [camError, setCamError] = useState("");

  // Load jsQR from CDN once
  useEffect(() => {
    if (window.jsQR) return;
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (open) {
      setMode("camera");
      setSearchValue("");
      setNotFound(false);
    } else {
      stopCamera();
    }
  }, [open]);

  useEffect(() => {
    if (open && mode === "camera") {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [open, mode]);

  async function startCamera() {
    setCamStatus("loading");
    setCamError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      try {
        const track = stream.getVideoTracks()[0];
        const caps = track.getCapabilities?.();
        if (caps?.focusMode?.includes?.("continuous")) {
          await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
        }
      } catch {}
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamStatus("scanning");
      scan();
    } catch (e) {
      setCamStatus("error");
      setCamError("Não foi possível aceder à câmara. Verifique as permissões ou use a introdução manual.");
    }
  }

  function stopCamera() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setCamStatus("idle");
  }

  function scan() {
    rafRef.current = requestAnimationFrame(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        scan();
        return;
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      if (window.jsQR) {
        const code = window.jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });
        if (code?.data) {
          stopCamera();
          handleSearch(code.data);
          return;
        }
      }
      scan();
    });
  }

  // Query the Cabin Base directly (real-time, no cache)
  async function handleSearch(rawValue) {
    setSearching(true);
    setNotFound(false);
    const value = (rawValue || "").trim().toUpperCase();
    if (!value) { setSearching(false); return; }

    try {
      // Try direct DB query by qr_code first
      let cabin = null;
      try {
        const results = await base44.entities.Cabin.filter({ qr_code: value });
        if (results && results.length > 0) cabin = results[0];
      } catch {}
      // Try by code
      if (!cabin) {
        try {
          const results = await base44.entities.Cabin.filter({ code: value });
          if (results && results.length > 0) cabin = results[0];
        } catch {}
      }
      // Fallback: load full list and match (handles case-insensitivity, partial matches)
      if (!cabin) {
        try {
          const all = await base44.entities.Cabin.list();
          cabin = all.find(c =>
            (c.qr_code || "").toUpperCase() === value ||
            (c.code || "").toUpperCase() === value ||
            (c.name || "").toUpperCase() === value
          );
        } catch {}
      }

      if (cabin) {
        onFoundCabin(cabin);
        onClose();
      } else {
        setNotFound(true);
      }
    } catch {
      setNotFound(true);
    }
    setSearching(false);
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md p-0 overflow-hidden">
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="w-5 h-5 text-blue-600" />
            Scanear QR da Cabine
          </DialogTitle>
        </DialogHeader>

        {/* Mode toggle */}
        <div className="flex gap-1 px-4 pb-2">
          <button onClick={() => setMode("camera")}
            className={cn("flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors",
              mode === "camera" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>
            <Camera className="w-4 h-4" />Câmara
          </button>
          <button onClick={() => { setMode("manual"); stopCamera(); }}
            className={cn("flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors",
              mode === "manual" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>
            <Keyboard className="w-4 h-4" />Manual
          </button>
        </div>

        {/* Camera mode */}
        {mode === "camera" && (
          <div className="relative bg-black aspect-square w-full overflow-hidden">
            <video ref={videoRef} className="w-full h-full object-cover" muted playsInline autoPlay />
            <canvas ref={canvasRef} className="hidden" />

            {camStatus === "scanning" && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative w-52 h-52">
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-blue-400 rounded-tl-lg" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-blue-400 rounded-tr-lg" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-blue-400 rounded-bl-lg" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-blue-400 rounded-br-lg" />
                  <div className="absolute left-2 right-2 h-0.5 bg-blue-400/80 animate-pulse top-1/2" />
                </div>
              </div>
            )}

            {camStatus === "loading" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 gap-3">
                <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                <p className="text-white text-sm">A iniciar câmara...</p>
              </div>
            )}

            {camStatus === "error" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 gap-3 px-6 text-center">
                <AlertCircle className="w-10 h-10 text-red-400" />
                <p className="text-white text-sm">{camError}</p>
                <div className="flex gap-2">
                  <Button size="sm" onClick={startCamera} className="bg-blue-600 hover:bg-blue-700">
                    <Camera className="w-4 h-4 mr-2" />Tentar novamente
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setMode("manual")}>
                    <Keyboard className="w-4 h-4 mr-2" />Manual
                  </Button>
                </div>
              </div>
            )}

            {searching && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 gap-3">
                <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                <p className="text-white text-sm">A consultar Base de Cabines...</p>
              </div>
            )}
          </div>
        )}

        {/* Manual mode */}
        {mode === "manual" && (
          <div className="px-4 py-3 space-y-3">
            <div>
              <Label>ID / Código / QR Code da Cabine</Label>
              <div className="flex gap-2">
                <Input value={searchValue} onChange={e => setSearchValue(e.target.value)}
                  placeholder="Ex: CAB-NAC-0001"
                  onKeyDown={e => e.key === "Enter" && handleSearch(searchValue)} autoFocus />
                <Button onClick={() => handleSearch(searchValue)} disabled={searching || !searchValue.trim()} size="icon">
                  {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            <p className="text-xs text-slate-400 text-center">
              A consulta pesquisa directamente a Base de Cabines do SIGMA.
            </p>
          </div>
        )}

        {/* Not found result */}
        {notFound && !searching && (
          <div className="px-4 pb-4 space-y-3">
            <div className="text-center bg-red-50 rounded-xl p-4 border border-red-100">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-2">
                <X className="w-7 h-7 text-red-600" />
              </div>
              <p className="text-sm font-bold text-red-600">QR CODE DA CABINE NÃO RECONHECIDO</p>
              <p className="text-xs text-slate-500 mt-1">
                O código "{searchValue || "(câmara)"} não corresponde a nenhuma cabine registada no SIGMA.
              </p>
            </div>
            <p className="text-xs text-slate-400 text-center">
              A consulta por QR não cria cabines automaticamente. Contacte o administrador para cadastrar a cabine.
            </p>
            <Button variant="outline" onClick={() => { setNotFound(false); setMode("camera"); }}
              className="w-full">
              <Camera className="w-4 h-4 mr-2" />Tentar Novamente
            </Button>
          </div>
        )}

        {/* Hint footer */}
        {!notFound && (
          <div className="px-4 py-3 text-center">
            <p className="text-xs text-slate-500">
              {mode === "camera"
                ? "Aponte a câmara para o QR Code da cabine."
                : "Digite o ID, código ou valor do QR Code da cabine."}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}