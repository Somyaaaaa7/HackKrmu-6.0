import { useEffect } from "react";
import "./LandscapeWarning.css";

export function isPortraitPhone() {
  if (typeof window === "undefined") return false;
  if (typeof window.orientation === "number" && Math.abs(window.orientation) === 90) return false;
  const angle = window.screen?.orientation?.angle;
  if (typeof angle === "number" && (angle === 90 || angle === 270)) return false;
  const type = window.screen?.orientation?.type || "";
  if (type.startsWith("landscape")) return false;
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(orientation: landscape)").matches
  ) {
    return false;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const vw = window.visualViewport?.width || w;
  const vh = window.visualViewport?.height || h;
  const cw = document.documentElement?.clientWidth || w;
  const ch = document.documentElement?.clientHeight || h;
  if (w > h || vw > vh || cw > ch) return false;

  const coarse =
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches) ||
    (navigator?.maxTouchPoints || 0) > 0;
  return (coarse && Math.min(w, h) < 620) || w < 520;
}

export default function LandscapeWarning({ onLandscapeReady, onDismiss }) {
  useEffect(() => {
    const check = () => {
      if (!isPortraitPhone()) {
        window.scrollTo(0, 0);
        [0, 60, 180].forEach((ms) =>
          setTimeout(() => window.dispatchEvent(new Event("resize")), ms)
        );
        onLandscapeReady?.();
      }
    };

    check();
    const fastPoll = setInterval(check, 60);
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);
    window.screen?.orientation?.addEventListener?.("change", check);
    window.visualViewport?.addEventListener("resize", check);

    const mq =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(orientation: landscape)")
        : null;
    mq?.addEventListener?.("change", check);

    return () => {
      clearInterval(fastPoll);
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
      window.screen?.orientation?.removeEventListener?.("change", check);
      window.visualViewport?.removeEventListener("resize", check);
      mq?.removeEventListener?.("change", check);
    };
  }, [onLandscapeReady]);

  return (
    <div className="lw-backdrop" role="dialog" aria-modal="true" aria-label="Landscape orientation notice">
      <div className="lw-box">
        <span className="corner-tick tl" aria-hidden="true" />
        <span className="corner-tick tr" aria-hidden="true" />
        <span className="corner-tick bl" aria-hidden="true" />
        <span className="corner-tick br" aria-hidden="true" />

        <div className="lw-icon" aria-hidden="true">&#8635;</div>
        <p className="lw-msg">Please watch in landscape for a better experience</p>
        <p className="lw-hint">Starts automatically once rotated</p>

        <button type="button" className="lw-btn" onClick={onDismiss}>
          Continue anyway &rarr;
        </button>
      </div>
    </div>
  );
}
