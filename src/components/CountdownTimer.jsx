import { useEffect, useState } from "react";
import { END_DATE, START_DATE, WARNING_HOURS } from "../config";
import "./CountdownTimer.css";

const pad = (n) => String(n).padStart(2, "0");

function splitDuration(ms) {
  const safe = Math.max(0, ms);
  return {
    days: pad(Math.floor(safe / (1000 * 60 * 60 * 24))),
    hrs: pad(Math.floor((safe / (1000 * 60 * 60)) % 24)),
    min: pad(Math.floor((safe / (1000 * 60)) % 60)),
    sec: pad(Math.floor((safe / 1000) % 60)),
  };
}

function resolveTimerState(nowMs) {
  const startMs = START_DATE.getTime();
  const endMs = END_DATE.getTime();
  const warnMs = WARNING_HOURS * 3600 * 1000;

  if (nowMs >= endMs) {
    return {
      phase: "ended",
      statusText: "HACKATHON ENDED • SEE YOU NEXT YEAR",
      parts: null,
    };
  }

  if (nowMs < startMs) {
    const remaining = startMs - nowMs;
    const isWarning = remaining <= warnMs;
    return {
      phase: isWarning ? "warning" : "normal",
      statusText: isWarning ? "LESS THAN 24 HOURS LEFT TO LAUNCH" : null,
      parts: splitDuration(remaining),
    };
  }

  const remainingToEnd = endMs - nowMs;
  const isFinal24h = remainingToEnd <= warnMs;
  return {
    phase: isFinal24h ? "warning" : "live",
    statusText: isFinal24h
      ? "FINAL 24 HOURS • SUBMISSION COUNTDOWN"
      : "HACKATHON LIVE • TIME REMAINING",
    parts: splitDuration(remainingToEnd),
  };
}

export default function CountdownTimer({ onEndedChange }) {
  const [state, setState] = useState(() => resolveTimerState(Date.now()));

  useEffect(() => {
    const update = () => {
      const next = resolveTimerState(Date.now());
      setState(next);
      onEndedChange?.(next.phase === "ended");
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [onEndedChange]);

  if (state.phase === "ended") {
    return (
      <div className="cd-ended-box" role="status" aria-live="polite">
        <span className="cd-tick tl" aria-hidden="true" />
        <span className="cd-tick tr" aria-hidden="true" />
        <span className="cd-tick bl" aria-hidden="true" />
        <span className="cd-tick br" aria-hidden="true" />
        <span className="cd-ended-kicker">{"{ 25TH – 27TH FEB 2027 }"}</span>
        <p className="cd-ended-title">Hackathon Ended — See You Next Year</p>
      </div>
    );
  }

  const units = [
    { label: "DAYS", value: state.parts.days },
    { label: "HRS", value: state.parts.hrs },
    { label: "MIN", value: state.parts.min },
    { label: "SEC", value: state.parts.sec },
  ];

  return (
    <div
      className={`cd-wrapper cd-wrapper--${state.phase}`}
      role="timer"
      aria-label="Hackathon countdown timer"
    >
      {state.statusText && (
        <div className={`cd-status-pill cd-status-pill--${state.phase}`}>
          <span className="cd-status-dot" aria-hidden="true" />
          <span>{state.statusText}</span>
        </div>
      )}

      <div className="cd-grid">
        {units.map((u, idx) => (
          <div className="cd-item" key={u.label}>
            <div className="cd-box">
              <span className="cd-tick tl" aria-hidden="true" />
              <span className="cd-tick tr" aria-hidden="true" />
              <span className="cd-tick bl" aria-hidden="true" />
              <span className="cd-tick br" aria-hidden="true" />
              <span className="cd-value">{u.value}</span>
            </div>
            <span className="cd-label">{u.label}</span>
            {idx < units.length - 1 && (
              <span className="cd-sep" aria-hidden="true">:</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
