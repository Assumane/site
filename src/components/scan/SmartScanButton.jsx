import { useState } from "react";
import { ScanLine } from "lucide-react";
import SmartScanDialog from "@/components/scan/SmartScanDialog";

export default function SmartScanButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105 active:scale-95 lg:bottom-6 lg:right-6"
        title="SIGMA Smart Scan"
        aria-label="Smart Scan"
      >
        <ScanLine className="h-6 w-6" />
      </button>
      <SmartScanDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}