import { useEffect, useState } from "react";
import "./RotateToLandscape.css";

export function isPortraitPhoneViewport() {
  if (typeof window === "undefined") return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w >= h) return false;
  const coarse =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const touch = coarse || (navigator?.maxTouchPoints || 0) > 0;
  return (touch && w < 640) || w < 520;
}

export default function RotateToLandscape({ onStatusChange }) {
  const [blocked, setBlocked] = useState(isPortraitPhoneViewport);

  useEffect(() => {
    let rafId = 0;
    const check = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const next = isPortraitPhoneViewport();
        setBlocked(next);
        onStatusChange?.(next);
      });
    };

    onStatusChange?.(isPortraitPhoneViewport());
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
    };
  }, [onStatusChange]);

  if (!blocked) return null;

  return (
    <div
      className="rtl-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape orientation"
    >
      <div className="rtl-card">
        <span className="corner-tick tl" aria-hidden="true" />
        <span className="corner-tick tr" aria-hidden="true" />
        <span className="corner-tick bl" aria-hidden="true" />
        <span className="corner-tick br" aria-hidden="true" />

        <div className="rtl-icon-wrap" aria-hidden="true">
          <svg className="rtl-phone-svg" viewBox="0 0 64 96" fill="none">
            <rect x="8" y="6" width="48" height="84" rx="8" stroke="currentColor" strokeWidth="3" />
            <rect x="14" y="16" width="36" height="58" rx="2" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <circle cx="32" cy="81" r="3" fill="currentColor" />
            <line x1="25" y1="11" x2="39" y2="11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>

        <p className="rtl-kicker">{"{ DISPLAY CALIBRATION }"}</p>
        <h2 className="rtl-title">ROTATE TO LANDSCAPE</h2>
        <p className="rtl-copy">
          HACK KRMU 6.0 is crafted for widescreen viewing. Turn your phone sideways to experience all 3D space visuals smoothly.
        </p>

        <div className="rtl-status">
          <span className="rtl-dot" aria-hidden="true" />
          <span>WAITING FOR LANDSCAPE MODE</span>
        </div>
      </div>
    </div>
  );
}
