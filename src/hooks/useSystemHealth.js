import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";

const CHECK_INTERVAL = 30000;
const RESPONSE_THRESHOLD = 3000;
const FAILURE_THRESHOLD = 3;
const COOLDOWN_MS = 60000;

/**
 * Monitora a saúde da API com circuit breaker.
 * Estados: healthy → degraded → down → circuit_open (cooldown) → half_open (retry)
 */
export function useSystemHealth() {
  const [status, setStatus] = useState("healthy");
  const [responseTime, setResponseTime] = useState(0);
  const [failures, setFailures] = useState(0);
  const [circuitOpen, setCircuitOpen] = useState(false);
  const [lastCheck, setLastCheck] = useState(null);
  const [uptime, setUptime] = useState(100);
  const [history, setHistory] = useState([]);
  const failuresRef = useRef(0);
  const circuitRef = useRef(false);
  const lastFailureTimeRef = useRef(0);
  const successCountRef = useRef(0);
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    const checkHealth = async () => {
      // Circuit breaker: if open and cooldown not elapsed, skip
      if (circuitRef.current) {
        if (Date.now() - lastFailureTimeRef.current < COOLDOWN_MS) {
          return; // Still in cooldown
        }
        // Half-open: try once
        circuitRef.current = false;
        setCircuitOpen(false);
      }

      const start = performance.now();
      try {
        await base44.entities.User.list("-created_date", 1);
        const elapsed = performance.now() - start;
        setResponseTime(elapsed);
        setLastCheck(new Date().toISOString());
        failuresRef.current = 0;
        setFailures(0);
        circuitRef.current = false;
        setCircuitOpen(false);
        successCountRef.current++;
        const newStatus = elapsed > RESPONSE_THRESHOLD ? "degraded" : "healthy";
        setStatus(newStatus);
        setUptime(prev => Math.round((prev * 0.95 + 100 * 0.05)));
        setHistory(prev => [...prev.slice(-29), { time: new Date().toISOString(), responseTime: Math.round(elapsed), status: newStatus }]);
      } catch (err) {
        failuresRef.current += 1;
        const f = failuresRef.current;
        setFailures(f);
        lastFailureTimeRef.current = Date.now();
        setLastCheck(new Date().toISOString());
        setStatus("down");
        setUptime(prev => Math.round(prev * 0.9));
        setHistory(prev => [...prev.slice(-29), { time: new Date().toISOString(), responseTime: 0, status: "down" }]);
        if (f >= FAILURE_THRESHOLD) {
          circuitRef.current = true;
          setCircuitOpen(true);
        }
      }
    };

    checkHealth();
    const timer = setInterval(checkHealth, CHECK_INTERVAL);
    return () => clearInterval(timer);
  }, []);

  const avgResponseTime = history.length > 0
    ? Math.round(history.filter(h => h.responseTime > 0).reduce((a, h) => a + h.responseTime, 0) / Math.max(1, history.filter(h => h.responseTime > 0).length))
    : 0;

  const uptimeSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);

  return {
    status, responseTime: Math.round(responseTime), avgResponseTime,
    failures, circuitOpen, lastCheck, uptime, history, uptimeSeconds,
    successCount: successCountRef.current,
  };
}