import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScanLine, Camera, AlertCircle, Loader2, XCircle } from "lucide-react";

/**
 * QRScannerDialog — usa jsQR (CDN) para ler QR Codes de selos.
 *
 * Props:
 *  - onScan(result: string): chamado SÓ quando o código é validado.
 *  - validate(raw): (raw) => boolean | { valid: boolean, message?: string }
 *      Valida o código contra a base de dados de selos.
 *      Se inválido, o scanner NÃO fecha, mostra a mensagem de erro e
 *      continua à procura de um novo código (utilizador permanece na mesma tela).
 *  - Autofoco contínuo activado quando suportado pelo dispositivo.
 */
export default function QRScannerDialog({ open, onClose, onScan, validate }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const [status, setStatus] = useState("idle"); // idle | loading | scanning | error
  const [errorMsg, setErrorMsg] = useState("");
  const [lastError, setLastError] = useState("");

  // Limpa a mensagem de erro inline ao fim de 4s
  useEffect(() => {
    if (!lastError) return;
    const t = setTimeout(() => setLastError(""), 4000);
    return () => clearTimeout(t);
  }, [lastError]);

  // Carrega jsQR do CDN uma vez
  useEffect(() => {
    if (window.jsQR) return;
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    startCamera();
    return () => stopCamera();
  }, [open]);

  async function startCamera() {
    setStatus("loading");
    setErrorMsg("");
    setLastError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;

      // Autofoco contínuo (se suportado pelo dispositivo)
      try {
        const track = stream.getVideoTracks()[0];
        const caps = track.getCapabilities?.();
        if (caps?.focusMode?.includes?.("continuous")) {
          await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
        }
      } catch {
        /* alguns dispositivos/dispositivos não suportam autofoco programável */
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStatus("scanning");
      scan();
    } catch (e) {
      setStatus("error");
      setErrorMsg("Não foi possível aceder à câmara. Verifique as permissões.");
    }
  }

  function stopCamera() {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setStatus("idle");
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
          // Validação contra a base de dados de selos
          if (validate) {
            const result = validate(code.data);
            const valid = typeof result === "boolean" ? result : result?.valid;
            if (!valid) {
              const msg = (typeof result === "object" && result?.message) ||
                "Código QR não reconhecido. Contacte o Administrador do Sistema.";
              setLastError(msg);
              // Mantém a câmara activa e continua à procura de um novo código
              scan();
              return;
            }
          }
          stopCamera();
          onScan(code.data);
          return;
        }
      }
      scan();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm p-0 overflow-hidden">
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="w-5 h-5 text-blue-600" />
            Ler QR Code do Selo
          </DialogTitle>
        </DialogHeader>

        <div className="relative bg-black aspect-square w-full overflow-hidden">
          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline autoPlay />
          <canvas ref={canvasRef} className="hidden" />

          {/* Scanning overlay */}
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

          {/* Loading */}
          {status === "loading" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 gap-3">
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
              <p className="text-white text-sm">A iniciar câmara...</p>
            </div>
          )}

          {/* Erro de câmara */}
          {status === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 gap-3 px-6 text-center">
              <AlertCircle className="w-10 h-10 text-red-400" />
              <p className="text-white text-sm">{errorMsg}</p>
              <Button size="sm" onClick={startCamera} className="bg-blue-600 hover:bg-blue-700">
                <Camera className="w-4 h-4 mr-2" />Tentar novamente
              </Button>
            </div>
          )}

          {/* Erro inline de QR não reconhecido (mantém o scanner aberto) */}
          {status === "scanning" && lastError && (
            <div className="absolute bottom-0 left-0 right-0 bg-red-600/95 text-white px-4 py-3 flex items-start gap-2 text-sm">
              <XCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p className="font-medium leading-snug">{lastError}</p>
            </div>
          )}
        </div>

        <div className="px-4 py-3 text-center">
          <p className="text-xs text-slate-500">
            {lastError
              ? "Aponte novamente para um QR Code válido para continuar."
              : "Aponte a câmara para o QR Code do selo. O autofoco ajusta-se automaticamente."}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}