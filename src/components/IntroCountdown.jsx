import { useEffect, useMemo, useState } from "react";
import { END_DATE, START_DATE } from "../config";
import "./IntroCountdown.css";

// 5x7 LED dot-matrix glyph patterns matching retro LED countdown displays
const MATRIX_DIGITS = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
};

function DotMatrixNumber({ text }) {
  const chars = text.split("");
  const glyphW = 5;
  const gapCols = 2;
  const step = 11;
  const totalCols = chars.length * glyphW + Math.max(0, chars.length - 1) * gapCols;
  const width = totalCols * step;
  const height = 7 * step;

  return (
    <svg
      className="ic-matrix-svg"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${text} days remaining`}
    >
      {chars.map((ch, cIdx) => {
        const rows = MATRIX_DIGITS[ch] || MATRIX_DIGITS["0"];
        const colOffset = cIdx * (glyphW + gapCols);
        return rows.map((rowStr, rIdx) =>
          rowStr.split("").map((bit, xIdx) => {
            const cx = (colOffset + xIdx) * step + step * 0.5;
            const cy = rIdx * step + step * 0.5;
            return (
              <rect
                key={`${cIdx}-${rIdx}-${xIdx}`}
                x={cx - 3.6}
                y={cy - 3.6}
                width={7.2}
                height={7.2}
                rx={1.8}
                className={bit === "1" ? "ic-dot is-lit" : "ic-dot"}
              />
            );
          })
        );
      })}
    </svg>
  );
}

export default function IntroCountdown({ onDone }) {
  const { targetDays, statusLabel } = useMemo(() => {
    const now = Date.now();
    const startMs = START_DATE.getTime();
    const endMs = END_DATE.getTime();
    if (now >= endMs) {
      return { targetDays: 0, statusLabel: "HACKATHON ENDED • SEE YOU NEXT YEAR" };
    }
    if (now >= startMs) {
      const remDays = Math.floor((endMs - now) / (1000 * 60 * 60 * 24));
      return { targetDays: remDays, statusLabel: "HACKATHON IS LIVE" };
    }
    // Uses Math.floor to stay 100% synced with the main website CountdownTimer DAYS digit
    const remainingMs = Math.max(0, startMs - now);
    const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
    return {
      targetDays: days,
      statusLabel:
        days === 0
          ? "LESS THAN 24 HOURS TO GO"
          : days === 1
            ? "DAY TO GO"
            : "DAYS TO GO",
    };
  }, []);

  const [displayNum, setDisplayNum] = useState(0);
  const [locked, setLocked] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let exitTimer = 0;
    let doneTimer = 0;
    const holdZeroMs = 460;
    const countDuration = targetDays > 0 ? Math.min(3600, Math.max(1650, targetDays * 46)) : 0;

    // Wait 2 painted animation frames so heavy initial Three.js/shader warm-up
    // never skips past "00" on mobile or first visit; accumulate clamped frame dt only.
    let warmupFrames = 2;
    let lastNow = 0;
    let elapsed = 0;
    let lastShown = 0;
    setDisplayNum(0);

    const step = (now) => {
      if (warmupFrames > 0) {
        warmupFrames -= 1;
        lastNow = now;
        rafId = requestAnimationFrame(step);
        return;
      }

      const dt = Math.min(Math.max(now - lastNow, 0), 34);
      lastNow = now;
      elapsed += dt;

      if (elapsed < holdZeroMs) {
        if (lastShown !== 0) {
          lastShown = 0;
          setDisplayNum(0);
        }
        rafId = requestAnimationFrame(step);
        return;
      }

      const k = countDuration > 0 ? Math.min(1, (elapsed - holdZeroMs) / countDuration) : 1;
      // Balanced linear + sine S-curve so 00 -> targetDays counts smoothly across painted frames
      const sCurve = 0.5 - 0.5 * Math.cos(Math.PI * k);
      const fluent = 0.55 * k + 0.45 * sCurve;
      const val = Math.round(targetDays * fluent);

      if (val !== lastShown) {
        lastShown = val;
        setDisplayNum(val);
      }

      if (k < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayNum(targetDays);
        setLocked(true);
        exitTimer = setTimeout(() => setExiting(true), 950);
        doneTimer = setTimeout(() => onDone?.(), 1500);
      }
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [targetDays, onDone]);

  const formatted = String(displayNum).padStart(2, "0");

  return (
    <div className={`ic-overlay ${exiting ? "is-exiting" : ""}`} aria-live="polite">
      <div className={`ic-center ${locked ? "is-locked" : ""}`}>
        <DotMatrixNumber text={formatted} />
        <p className={`ic-label ${locked ? "is-visible" : ""}`}>{statusLabel}</p>
        <p className={`ic-sub ${locked ? "is-visible" : ""}`}>
          HACK KRMU 6.0 &bull; 25&ndash;27 FEB 2027
        </p>
      </div>

      <button type="button" className="ic-skip" onClick={() => onDone?.()}>
        Skip &rarr;
      </button>
    </div>
  );
}
