import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ScanLine, Camera, AlertCircle, Loader2, XCircle,
  SwitchCamera, Flashlight, FlashlightOff, Keyboard, Search,
} from "lucide-react";
import { identifyScannedCode, logScanAudit } from "@/lib/smartScan";
import { base44 } from "@/api/base44Client";
import { createPageUrl } from "@/utils";
import SmartScanResult from "@/components/scan/SmartScanResult";

const SCAN_COOLDOWN_MS = 2500; // evita leituras repetidas do mesmo código

export default function SmartScanDialog({ open, onClose }) {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastCodeRef = useRef("");
  const lastTimeRef = useRef(0);
  const torchRef = useRef(null);

  const [status, setStatus] = useState("idle"); // idle | loading | scanning | error | identifying
  const [errorMsg, setErrorMsg] = useState("");
  const [inlineError, setInlineError] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [facingMode, setFacingMode] = useState("environment");
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [result, setResult] = useState(null);
  const [user, setUser] = useState(null);

  // Carrega utilizador actual
  useEffect(() => {
    if (open) base44.auth.me().then(setUser).catch(() => {});
  }, [open]);

  // Carrega jsQR do CDN (fallback para BarcodeDetector indisponível)
  useEffect(() => {
    if (window.jsQR) return;
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setResult(null);
      setManualMode(false);
      setManualCode("");
      setInlineError("");
      return;
    }
    if (!manualMode) startCamera();
    return () => stopCamera();
  }, [open, facingMode, manualMode]);

  async function startCamera() {
    setStatus("loading");
    setErrorMsg("");
    setInlineError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;

      // Verificar suporte de lanterna
      try {
        const track = stream.getVideoTracks()[0];
        const caps = track.getCapabilities?.();
        if (caps?.torch) {
          setTorchSupported(true);
          torchRef.current = track;
        } else {
          setTorchSupported(false);
        }
        // Autofoco contínuo
        if (caps?.focusMode?.includes?.("continuous")) {
          await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
        }
      } catch {
        setTorchSupported(false);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStatus("scanning");
      scan();
    } catch (e) {
      setStatus("error");
      setErrorMsg("Não foi possível aceder à câmara. Verifique as permissões ou use a introdução manual.");
    }
  }

  function stopCamera() {
    if (torchRef.current && torchOn) {
      try { torchRef.current.applyConstraints({ advanced: [{ torch: false }] }); } catch {}
      setTorchOn(false);
    }
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    torchRef.current = null;
    setStatus("idle");
  }

  async function toggleTorch() {
    if (!torchRef.current) return;
    try {
      const next = !torchOn;
      await torchRef.current.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }

  function switchCamera() {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  }

  const handleCode = useCallback(
    async (raw) => {
      const code = String(raw ?? "").trim();
      if (!code) return;

      // Evita leituras repetidas do mesmo código durante a operação
      const now = Date.now();
      if (code === lastCodeRef.current && now - lastTimeRef.current < SCAN_COOLDOWN_MS) return;
      lastCodeRef.current = code;
      lastTimeRef.current = now;

      stopCamera();
      setStatus("identifying");
      try {
        const scanResult = await identifyScannedCode(code);
        await logScanAudit(user, scanResult, "scan");
        setResult(scanResult);
        setStatus("idle");
      } catch {
        setStatus("scanning");
        setInlineError("Erro ao consultar a base de dados. Tente novamente.");
        startCamera();
      }
    },
    [user]
  );

  // Detecção via BarcodeDetector nativo (suporta QR + códigos de barras)
  async function scanWithBarcodeDetector() {
    if (!("BarcodeDetector" in window)) return false;
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      const detector = new window.BarcodeDetector({ formats });
      rafRef.current = requestAnimationFrame(async function detect() {
        const video = videoRef.current;
        if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) {
          rafRef.current = requestAnimationFrame(detect);
          return;
        }
        try {
          const barcodes = await detector.detect(video);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            handleCode(barcodes[0].rawValue);
            return;
          }
        } catch {
          // BarcodeDetector pode falhar occasionally em frames escuros
        }
        rafRef.current = requestAnimationFrame(detect);
      });
      return true;
    } catch {
      return false;
    }
  }

  // Fallback com jsQR (apenas QR Codes)
  function scanWithJsQR() {
    rafRef.current = requestAnimationFrame(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        scanWithJsQR();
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
          handleCode(code.data);
          return;
        }
      }
      scanWithJsQR();
    });
  }

  async function scan() {
    const detected = await scanWithBarcodeDetector();
    if (!detected) scanWithJsQR();
  }

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleCode(manualCode.trim());
  };

  const handleNavigate = (page) => {
    onClose();
    navigate(createPageUrl(page));
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md p-0 overflow-hidden">
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="w-5 h-5 text-primary" />
            SIGMA Smart Scan
          </DialogTitle>
        </DialogHeader>

        {/* Resultado identificado */}
        {result ? (
          <SmartScanResult result={result} user={user} onClose={onClose} onNavigate={handleNavigate} />
        ) : manualMode ? (
          /* Introdução manual */
          <div className="px-4 py-6 space-y-4">
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <Input
                type="text"
                placeholder="Introduza o código (QR, número do selo, cabine ou peça)"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                autoFocus
                className="text-base"
              />
              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={!manualCode.trim() || status === "identifying"}>
                  {status === "identifying" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Search className="w-4 h-4 mr-2" />}
                  Identificar
                </Button>
                <Button type="button" variant="outline" onClick={() => { setManualMode(false); setManualCode(""); }}>
                  <Camera className="w-4 h-4 mr-2" />Scanner
                </Button>
              </div>
            </form>
            {inlineError && (
              <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />{inlineError}
              </p>
            )}
          </div>
        ) : (
          /* Câmara / scanner */
          <>
            <div className="relative bg-black aspect-square w-full overflow-hidden">
              <video ref={videoRef} className="w-full h-full object-cover" muted playsInline autoPlay />
              <canvas ref={canvasRef} className="hidden" />

              {/* Overlay de scan */}
              {status === "scanning" && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="relative w-52 h-52">
                    <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-blue-400 rounded-tl-lg" />
                    <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-blue-400 rounded-tr-lg" />
                    <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-blue-400 rounded-bl-lg" />
                    <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-blue-400 rounded-br-lg" />
                    <div className="absolute left-2 right-2 h-0.5 bg-blue-400/80 animate-[scan_2s_ease-in-out_infinite] top-1/2" />
                  </div>
                </div>
              )}

              {/* Controlos de câmara */}
              {status === "scanning" && (
                <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
                  {torchSupported && (
                    <button
                      type="button"
                      onClick={toggleTorch}
                      className="rounded-full bg-black/60 p-2.5 text-white backdrop-blur transition hover:bg-black/80"
                      title={torchOn ? "Desligar lanterna" : "Ligar lanterna"}
                    >
                      {torchOn ? <FlashlightOff className="h-5 w-5" /> : <Flashlight className="h-5 w-5" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={switchCamera}
                    className="rounded-full bg-black/60 p-2.5 text-white backdrop-blur transition hover:bg-black/80"
                    title="Alternar câmara"
                  >
                    <SwitchCamera className="h-5 w-5" />
                  </button>
                </div>
              )}

              {/* Loading */}
              {status === "loading" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 gap-3">
                  <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                  <p className="text-white text-sm">A iniciar câmara...</p>
                </div>
              )}

              {/* Identificando */}
              {status === "identifying" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 gap-3">
                  <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                  <p className="text-white text-sm">A identificar registo...</p>
                </div>
              )}

              {/* Erro de câmara */}
              {status === "error" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 gap-3 px-6 text-center">
                  <AlertCircle className="w-10 h-10 text-red-400" />
                  <p className="text-white text-sm">{errorMsg}</p>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={startCamera} className="bg-blue-600 hover:bg-blue-700">
                      <Camera className="w-4 h-4 mr-2" />Tentar novamente
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setManualMode(true)}>
                      <Keyboard className="w-4 h-4 mr-2" />Manual
                    </Button>
                  </div>
                </div>
              )}

              {/* Erro inline */}
              {status === "scanning" && inlineError && (
                <div className="absolute bottom-0 left-0 right-0 bg-red-600/95 text-white px-4 py-3 flex items-start gap-2 text-sm">
                  <XCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">{inlineError}</p>
                </div>
              )}
            </div>

            <div className="px-4 py-3 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Aponte para QR Code ou código de barras de selos, cabines ou peças.
              </p>
              <Button size="sm" variant="ghost" onClick={() => setManualMode(true)}>
                <Keyboard className="w-4 h-4 mr-1.5" />Manual
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}