import { useCallback, useEffect, useRef, useState } from "react";
import { PAGES, PAGE_SCROLL_STEP } from "../config";

const TOTAL_PAGES = PAGES.length;
const TOTAL_SPAN = TOTAL_PAGES * PAGE_SCROLL_STEP;
const mod = (n, m) => ((n % m) + m) % m;

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInOutGlide = (t) => {
  const c = easeInOutCubic(t);
  const s = -(Math.cos(Math.PI * t) - 1) / 2;
  return 0.45 * c + 0.55 * s;
};
const smoothstep01 = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

export function getPageTransition(delta, span = 0.78, enterScale = 0.3, exitScale = 0.4) {
  const absDelta = Math.abs(delta);
  if (absDelta <= 0.002) return undefined;
  const k = smoothstep01(absDelta / span);
  const opacity = Math.max(0, 1 - k * 1.15);
  if (delta < 0) {
    return {
      transform: `scale(${(1 - k * enterScale).toFixed(4)})`,
      opacity,
      pointerEvents: k < 0.35 ? "auto" : "none",
    };
  }
  return {
    transform: `scale(${(1 + k * exitScale).toFixed(4)})`,
    opacity,
    pointerEvents: k < 0.35 ? "auto" : "none",
  };
}

/**
 * Shared virtual infinite scroll controller:
 * - `spaceScrollRef` feeds SpaceBackground (includes gentle idle drift + scroll warp)
 * - `progress` (0 .. TOTAL_PAGES) tracks user page navigation cleanly for RocketRail & future pages
 * - `interceptScrollRef` lets an active page (e.g. Team fly-through) consume wheel/touch/key scroll before turning page
 */
export function useSpaceScroll() {
  const spaceScrollRef = useRef({ target: 0, cur: 0 });
  const interceptScrollRef = useRef(null);
  const manualInterruptRef = useRef(null);
  const pageTargetRef = useRef(0);
  const pageCurRef = useRef(0);
  const glideRef = useRef(null);

  const [progress, setProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isThrusting, setIsThrusting] = useState(false);

  const jumpToPage = useCallback((index, customDurationMs) => {
    const wrappedTarget = mod(index, TOTAL_PAGES);
    const currentWrapped = mod(pageCurRef.current / PAGE_SCROLL_STEP, TOTAL_PAGES);
    let delta = wrappedTarget - currentWrapped;
    if (delta > TOTAL_PAGES / 2) delta -= TOTAL_PAGES;
    if (delta < -TOTAL_PAGES / 2) delta += TOTAL_PAGES;

    const pxDelta = delta * PAGE_SCROLL_STEP;
    if (Math.abs(pxDelta) < 2) return;

    // Paced glide so every intermediate page & 3D transition is clearly visible
    const duration =
      typeof customDurationMs === "number"
        ? customDurationMs
        : Math.min(3200, Math.max(950, Math.abs(delta) * 720));
    glideRef.current = {
      startCur: pageCurRef.current,
      startSpaceTarget: spaceScrollRef.current.target,
      pxDelta,
      startTime: performance.now(),
      duration,
    };
  }, []);

  useEffect(() => {
    let touchY = 0;

    const addDelta = (d) => {
      manualInterruptRef.current?.();
      if (interceptScrollRef.current?.(d)) {
        return;
      }
      glideRef.current = null;
      pageTargetRef.current += d;
      spaceScrollRef.current.target += d;
    };

    const canInnerScrollConsume = (target, deltaY) => {
      const el = target?.closest?.(".about-page, .sponsors-page, .themes-page:not(.is-revealed-stage), .faq-panel");
      if (!el || el.scrollHeight <= el.clientHeight + 4) return false;
      if (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 2) return true;
      if (deltaY < 0 && el.scrollTop > 2) return true;
      return false;
    };

    const onWheel = (e) => {
      if (canInnerScrollConsume(e.target, e.deltaY)) return;
      addDelta(e.deltaY);
    };
    const onTouchStart = (e) => {
      if (!e.touches?.length) return;
      touchY = e.touches[0].clientY;
    };
    const onTouchMove = (e) => {
      if (!e.touches?.length) return;
      const y = e.touches[0].clientY;
      const dy = (touchY - y) * 2.2;
      touchY = y;
      if (canInnerScrollConsume(e.target, dy)) return;
      addDelta(dy);
    };
    const onKeyDown = (e) => {
      if (["ArrowDown", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        addDelta(PAGE_SCROLL_STEP * 0.5);
      } else if (["ArrowUp", "PageUp"].includes(e.key)) {
        e.preventDefault();
        addDelta(-PAGE_SCROLL_STEP * 0.5);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("keydown", onKeyDown);

    let rafId = 0;
    let lastTick = performance.now();
    const tick = (now = performance.now()) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
      lastTick = now;

      const g = glideRef.current;
      if (g) {
        const rawT = Math.min(1, (now - g.startTime) / g.duration);
        const eased = easeInOutGlide(rawT);
        pageCurRef.current = g.startCur + g.pxDelta * eased;
        pageTargetRef.current = pageCurRef.current;
        spaceScrollRef.current.target = g.startSpaceTarget + g.pxDelta * eased;

        const wrappedPx = mod(pageCurRef.current, TOTAL_SPAN);
        const pageProg = wrappedPx / PAGE_SCROLL_STEP;
        setProgress(pageProg);
        setActiveIndex(Math.round(pageProg) % TOTAL_PAGES);
        setIsThrusting(rawT < 0.92);

        if (rawT >= 1) {
          glideRef.current = null;
          setIsThrusting(false);
        }
        return;
      }

      const diff = pageTargetRef.current - pageCurRef.current;

      if (Math.abs(diff) > 0.04) {
        // Frame-rate independent smooth damping across 60Hz/120Hz/144Hz displays
        pageCurRef.current += diff * (1 - Math.exp(-dt * 5.8));
        const wrappedPx = mod(pageCurRef.current, TOTAL_SPAN);
        const pageProg = wrappedPx / PAGE_SCROLL_STEP;
        setProgress(pageProg);
        setActiveIndex(Math.round(pageProg) % TOTAL_PAGES);
        setIsThrusting(Math.abs(diff) > 12);
      } else {
        setIsThrusting(false);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return {
    spaceScrollRef,
    interceptScrollRef,
    manualInterruptRef,
    progress,
    activeIndex,
    isThrusting,
    jumpToPage,
  };
}
