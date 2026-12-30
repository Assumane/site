import { useState, useEffect, useRef } from "react";

/**
 * useGlitchEffect — fires a glitch animation whenever `trigger` changes.
 * Returns { glitching }
 */
export function useGlitchEffect(trigger, durationMs = 700) {
  const [glitching, setGlitching] = useState(false);
  const prevRef = useRef(trigger);

  useEffect(() => {
    if (prevRef.current !== trigger) {
      prevRef.current = trigger;
    }
    setGlitching(true);
    const t = setTimeout(() => setGlitching(false), durationMs);
    return () => clearTimeout(t);
  }, [trigger]); // eslint-disable-line

  return { glitching };
}