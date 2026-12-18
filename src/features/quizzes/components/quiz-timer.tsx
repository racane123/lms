"use client";

import { useEffect, useRef, useState } from "react";

function format(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Counts down to the SERVER's deadline and submits the surrounding form at zero. */
export function QuizTimer({ deadlineMs, serverNowMs }: { deadlineMs: number; serverNowMs: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const offset = useRef(serverNowMs - Date.now()); // compensates for a wrong clock on the student's device
  const fired = useRef(false);
  const [left, setLeft] = useState(() => deadlineMs - (Date.now() + offset.current));

  useEffect(() => {
    const tick = () => {
      const remaining = deadlineMs - (Date.now() + offset.current);
      setLeft(remaining);
      if (remaining <= 0 && !fired.current) {
        fired.current = true;
        ref.current?.closest("form")?.requestSubmit();
      }
    };
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadlineMs]);

  const secs = Math.ceil(left / 1000);
  const announce = [300, 60, 10].includes(secs) ? `${secs >= 60 ? `${secs / 60} minute${secs === 60 ? "" : "s"}` : `${secs} seconds`} remaining` : "";

  return (
    <div ref={ref} className="sticky top-2 z-10 flex items-center justify-between rounded-md border bg-background px-3 py-2 shadow-sm">
      <span className="text-sm text-muted-foreground">Time remaining</span>
      <span role="timer" className={`font-mono text-lg font-semibold ${left <= 60_000 ? "text-destructive" : ""}`}>{format(left)}</span>
      <span className="sr-only" aria-live="polite">{announce}</span>
    </div>
  );
}
