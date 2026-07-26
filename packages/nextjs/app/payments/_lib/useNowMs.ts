"use client";

import { useEffect, useState } from "react";

/**
 * One clock for the surface. It starts at 0 rather than Date.now() so the
 * first render stays pure and matches the server output; callers hold the
 * skeleton until it ticks.
 */
export const useNowMs = () => {
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return nowMs;
};
