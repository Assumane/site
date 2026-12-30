import { useState, useEffect } from "react";
import { generateMetrics } from "@/lib/opsMetrics";

export function useOpsMetrics() {
  const [metrics, setMetrics] = useState(() => generateMetrics(null));
  const [history, setHistory] = useState([]);
  useEffect(() => {
    const interval = setInterval(() => {
      setMetrics(prev => {
        const next = generateMetrics(prev);
        setHistory(h => [...h.slice(-29), next]);
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);
  return { ...metrics, history };
}