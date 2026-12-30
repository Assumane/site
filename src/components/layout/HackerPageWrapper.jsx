import { useEffect, useState } from "react";

/**
 * HackerPageWrapper — wraps page content with hacker-style overlays:
 * - Top status bar with blinking indicators
 * - Corner bracket decorations
 * - Animated data lines
 */
export default function HackerPageWrapper({ children, pageName }) {
  const [time, setTime] = useState(new Date());
  const [dots, setDots] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    const d = setInterval(() => setDots(p => (p + 1) % 4), 400);
    return () => { clearInterval(t); clearInterval(d); };
  }, []);

  const pad = n => String(n).padStart(2, "0");
  const ts = `${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`;
  const ds = `${time.getFullYear()}-${pad(time.getMonth()+1)}-${pad(time.getDate())}`;

  return (
    <div className="relative min-h-screen" style={{ color: "rgba(0,255,136,0.9)" }}>

      {/* Top status strip */}
      <div className="sticky top-0 z-40 flex items-center justify-between px-4 py-1.5 text-xs font-mono overflow-hidden"
        style={{
          background: "rgba(0,5,3,0.9)",
          borderBottom: "1px solid rgba(0,255,136,0.12)",
          backdropFilter: "blur(8px)"
        }}>
        {/* Left */}
        <div className="flex items-center gap-4">
          <span style={{ color: "rgba(0,255,136,0.4)" }}>
            [MECTS/SYS] <span style={{ color: "#00ff88" }}>{ds}</span>
          </span>
          <span style={{ color: "rgba(0,229,255,0.5)" }}>
            T:{ts}
          </span>
          <span style={{ color: "rgba(0,255,136,0.3)" }}>
            {"▓".repeat(dots)}{"░".repeat(3-dots)}
          </span>
        </div>
        {/* Right */}
        <div className="flex items-center gap-4">
          <span className="hidden sm:flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full inline-block animate-pulse" style={{ background: "#00ff88", boxShadow: "0 0 6px #00ff88" }} />
            <span style={{ color: "rgba(0,255,136,0.5)" }}>SECURE</span>
          </span>
          <span className="hidden md:flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full inline-block animate-pulse" style={{ background: "#00e5ff", boxShadow: "0 0 6px #00e5ff", animationDelay: "0.3s" }} />
            <span style={{ color: "rgba(0,229,255,0.5)" }}>ENCRYPTED</span>
          </span>
          <span style={{ color: "rgba(0,255,136,0.3)" }}>
            VER.2.4.1
          </span>
        </div>
      </div>

      {/* Page content */}
      <div className="relative">
        {children}
      </div>

      {/* Bottom status strip */}
      <div className="fixed bottom-0 left-64 right-0 z-30 flex items-center justify-between px-4 py-1 text-xs font-mono"
        style={{
          background: "rgba(0,5,3,0.88)",
          borderTop: "1px solid rgba(0,255,136,0.1)",
          backdropFilter: "blur(8px)"
        }}>
        <span style={{ color: "rgba(0,255,136,0.35)" }}>
          ◄ SIGMA-MECTS MAINTENANCE CONTROL SYSTEM ►
        </span>
        <span style={{ color: "rgba(0,255,136,0.25)" }} className="hidden sm:block">
          ACCESS_LEVEL:AUTHORIZED | SESSION_ACTIVE
        </span>
      </div>
    </div>
  );
}