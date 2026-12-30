import { useState, useRef } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

const THRESHOLD = 70;
const MAX_PULL = 100;

export default function PullToRefresh({ onRefresh, children }) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(0);
  const pulling = useRef(false);

  const handleTouchStart = (e) => {
    if (window.scrollY <= 0 && !refreshing) {
      startY.current = e.touches[0].clientY;
      pulling.current = true;
    }
  };

  const handleTouchMove = (e) => {
    if (!pulling.current || refreshing) return;
    const diff = e.touches[0].clientY - startY.current;
    if (diff > 0) setPullDistance(Math.min(diff * 0.5, MAX_PULL));
  };

  const handleTouchEnd = async () => {
    if (!pulling.current) return;
    pulling.current = false;
    if (pullDistance >= THRESHOLD) {
      setRefreshing(true);
      setPullDistance(THRESHOLD);
      try { await onRefresh?.(); } catch {}
      setRefreshing(false);
    }
    setPullDistance(0);
  };

  const progress = Math.min(pullDistance / THRESHOLD, 1);

  return (
    <div onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
      <div className="flex items-center justify-center overflow-hidden transition-all" style={{ height: refreshing ? THRESHOLD : pullDistance }}>
        {refreshing ? (
          <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
        ) : pullDistance > 0 ? (
          <RefreshCw className="w-6 h-6 text-blue-400" style={{ transform: `rotate(${progress * 180}deg)`, opacity: progress }} />
        ) : null}
      </div>
      {children}
    </div>
  );
}