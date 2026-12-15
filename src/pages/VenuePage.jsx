import { useEffect, useRef } from "react";
import { VENUE_INFO } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./VenuePage.css";

// Bundled Earth Studio zoom frames (src/assets/venue/footage/frame_000.jpg .. frame_240.jpg)
const FOOTAGE_GLOB = import.meta.glob("../assets/venue/footage/*.jpg", {
  eager: true,
  import: "default",
});
const FRAME_URLS = Object.keys(FOOTAGE_GLOB)
  .sort()
  .map((k) => FOOTAGE_GLOB[k]);
const TOTAL_FRAMES = FRAME_URLS.length || 241;

const POOL_AHEAD = 20;
const POOL_BEHIND = 3;

// Timeline (seconds) — starts once settled cleanly onto Venue
const TITLE_ZOOM_START = 1.0; // Giant centered "VENUE?" starts rushing past camera
const TITLE_ZOOM_END = 2.85; // "VENUE?" has completely passed
const EARTH_APPEAR = 2.75; // Earth sphere emerges smoothly in space
const ROCKET_START = 2.85; // Rocket ONLY appears after flying completely through "VENUE?"
const ROCKET_END = 6.0; // Rocket enters Earth's atmosphere
const ZOOM_START = 4.9; // Crisp Google Earth zoom starts
const ZOOM_END = 12.8; // Reaches campus zoom cleanly
const CAMPUS_FADE_START = 11.9; // Overlaps smoothly with final zoom momentum into hero photo
const CAMPUS_FADE_END = 12.85; // Quick, seamless transition onto K.R. Mangalam University hero photo

// Pinned milestone bitmaps (globe + campus overhead) + bounded sliding window cache
const PINNED_FRAMES = new Map();
const SLIDING_FRAMES = new Map();
const IN_FLIGHT = new Set();
let CAMPUS_BMP = null;
let campusLoading = false;

function loadBitmap(url) {
  return fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.blob();
    })
    .then((blob) =>
      typeof createImageBitmap === "function"
        ? createImageBitmap(blob)
        : new Promise((resolve, reject) => {
            const img = new Image();
            const objUrl = URL.createObjectURL(blob);
            img.onload = () => {
              URL.revokeObjectURL(objUrl);
              resolve(img);
            };
            img.onerror = (err) => {
              URL.revokeObjectURL(objUrl);
              reject(err);
            };
            img.src = objUrl;
          })
    );
}

function ensureCampusPhoto() {
  if (CAMPUS_BMP || campusLoading || !VENUE_INFO.campusPhoto) return;
  campusLoading = true;
  loadBitmap(VENUE_INFO.campusPhoto)
    .then((bmp) => {
      CAMPUS_BMP = bmp;
    })
    .catch(() => {})
    .finally(() => {
      campusLoading = false;
    });
}

function requestFrame(idx) {
  if (idx < 0 || idx >= TOTAL_FRAMES || !FRAME_URLS[idx]) return;
  if (PINNED_FRAMES.has(idx) || SLIDING_FRAMES.has(idx) || IN_FLIGHT.has(idx)) return;
  IN_FLIGHT.add(idx);
  loadBitmap(FRAME_URLS[idx])
    .then((bmp) => {
      if (idx === 0 || idx === TOTAL_FRAMES - 1) {
        PINNED_FRAMES.set(idx, bmp);
      } else {
        SLIDING_FRAMES.set(idx, bmp);
      }
    })
    .catch(() => {})
    .finally(() => {
      IN_FLIGHT.delete(idx);
    });
}

function syncSlidingWindow(centerIdx) {
  const minKeep = Math.max(1, centerIdx - POOL_BEHIND);
  const maxKeep = Math.min(TOTAL_FRAMES - 2, centerIdx + POOL_AHEAD);

  for (const [idx, bmp] of SLIDING_FRAMES.entries()) {
    if (idx < minKeep - 2 || idx > maxKeep + 4) {
      SLIDING_FRAMES.delete(idx);
      if (bmp && typeof bmp.close === "function") {
        bmp.close();
      }
    }
  }

  requestFrame(0);
  requestFrame(TOTAL_FRAMES - 1);
  ensureCampusPhoto();
  for (let i = Math.max(1, centerIdx); i <= maxKeep; i++) {
    requestFrame(i);
  }
}

function releaseSlidingFrames() {
  for (const [idx, bmp] of SLIDING_FRAMES.entries()) {
    SLIDING_FRAMES.delete(idx);
    if (bmp && typeof bmp.close === "function") {
      bmp.close();
    }
  }
}

function getFrame(idx) {
  const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, idx));
  if (PINNED_FRAMES.has(clamped)) return PINNED_FRAMES.get(clamped);
  if (SLIDING_FRAMES.has(clamped)) return SLIDING_FRAMES.get(clamped);
  for (let d = 1; d < TOTAL_FRAMES; d++) {
    const down = clamped - d;
    if (down >= 0) {
      if (PINNED_FRAMES.has(down)) return PINNED_FRAMES.get(down);
      if (SLIDING_FRAMES.has(down)) return SLIDING_FRAMES.get(down);
    }
    const up = clamped + d;
    if (up < TOTAL_FRAMES) {
      if (PINNED_FRAMES.has(up)) return PINNED_FRAMES.get(up);
      if (SLIDING_FRAMES.has(up)) return SLIDING_FRAMES.get(up);
    }
  }
  return null;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smoothstep = (x, a, b) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

function getCoverRect(imgW, imgH, boxW, boxH) {
  const scale = Math.max(boxW / imgW, boxH / imgH);
  const dw = imgW * scale;
  const dh = imgH * scale;
  return {
    dx: (boxW - dw) * 0.5,
    dy: (boxH - dh) * 0.5,
    dw,
    dh,
  };
}

export default function VenuePage({ progress = 0, totalPages = 10 }) {
  const canvasRef = useRef(null);
  const titleRef = useRef(null);
  const controlsRef = useRef(null);
  const animRef = useRef({ started: false, t0: 0 });

  // Page index 9 ("Venue")
  let delta = progress - 9;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  const isVisible = absDelta < 0.78;
  const isFocused = absDelta < 0.14;

  // Trigger launch timing & media loading ONLY once settled onto Venue (eliminates lag while leaving FAQ'S)
  useEffect(() => {
    if (!isVisible) {
      animRef.current.started = false;
      releaseSlidingFrames();
      return;
    }
    if (isFocused && !animRef.current.started) {
      animRef.current.started = true;
      animRef.current.t0 = performance.now();
      requestFrame(0);
      requestFrame(TOTAL_FRAMES - 1);
      ensureCampusPhoto();
      for (let i = 1; i <= 16; i++) requestFrame(i);
    }
  }, [isVisible, isFocused]);

  const handleReplay = () => {
    animRef.current.started = true;
    animRef.current.t0 = performance.now();
    syncSlidingWindow(0);
  };

  useEffect(() => {
    if (!isVisible) return undefined;
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext("2d", { alpha: true });
    if (!ctx) return undefined;

    let W = 0;
    let H = 0;
    let cx = 0;
    let cy = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = W * 0.5;
      cy = H * 0.5;
    };
    resize();
    window.addEventListener("resize", resize);

    const drawRocket = (x, yb, scale, flame, alpha) => {
      if (alpha <= 0.005) return;
      const h = Math.min(W, H) * 0.24 * scale;
      const w = h * 0.1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, yb);

      if (flame > 0) {
        const fh = h * (0.78 + 0.78 * flame) * (0.88 + Math.random() * 0.24);
        const fg = ctx.createLinearGradient(0, 0, 0, fh);
        fg.addColorStop(0, "#ffffff");
        fg.addColorStop(0.22, "#ffd97d");
        fg.addColorStop(0.65, "rgba(255, 118, 28, 0.72)");
        fg.addColorStop(1, "rgba(255, 48, 0, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-w * 0.5, 0);
        ctx.quadraticCurveTo(0, fh * 1.15, w * 0.5, 0);
        ctx.fill();
      }

      const bodyGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      bodyGrad.addColorStop(0, "#9ba2b0");
      bodyGrad.addColorStop(0.45, "#ffffff");
      bodyGrad.addColorStop(1, "#7e8592");
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(-w / 2, -h, w, h);

      ctx.fillStyle = "#16181d";
      ctx.fillRect(-w / 2, -h * 0.2, w, h * 0.2);
      ctx.fillRect(-w / 2, -h * 0.62, w, h * 0.075);

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h);
      ctx.quadraticCurveTo(0, -h * 1.28, w / 2, -h);
      ctx.fill();

      ctx.fillStyle = "#e83b44";
      ctx.fillRect(-w / 2, -h * 0.5, w, h * 0.045);
      ctx.restore();
    };

    let lastSyncedWindow = -1;
    let rafId = 0;
    const render = (now) => {
      const a = animRef.current;
      const t = a.started ? Math.max(0, (now - a.t0) / 1000) : 0;

      // 1) Giant centered "VENUE?" holds steady dead center, then glides smoothly past camera without pixel snapping
      if (titleRef.current) {
        if (t >= TITLE_ZOOM_END) {
          titleRef.current.style.opacity = "0";
          titleRef.current.style.visibility = "hidden";
        } else {
          const introAlpha = a.started ? smoothstep(t, 0.0, 0.35) : 1;
          const flyU = smoothstep(t, TITLE_ZOOM_START, TITLE_ZOOM_END);
          const scale =
            1 + (Math.pow(9.0, Math.pow(flyU, 1.45)) - 1);
          const fadeOut = 1 - smoothstep(t, TITLE_ZOOM_START + 0.55, TITLE_ZOOM_END);
          const alpha = introAlpha * fadeOut;

          titleRef.current.style.visibility = "visible";
          titleRef.current.style.opacity = String(clamp(alpha, 0, 1));
          titleRef.current.style.transform = `translate3d(-50%, -50%, 0) scale(${scale.toFixed(4)})`;
        }
      }

      if (controlsRef.current) {
        const btnAlpha = smoothstep(t, ROCKET_END + 0.2, ROCKET_END + 1.0);
        controlsRef.current.style.opacity = String(btnAlpha);
        controlsRef.current.style.pointerEvents = btnAlpha > 0.2 ? "auto" : "none";
      }

      ctx.clearRect(0, 0, W, H);

      const zoomNorm = smoothstep(t, ZOOM_START, ZOOM_END);
      const exactFrame = zoomNorm * (TOTAL_FRAMES - 1);
      const fLo = Math.floor(exactFrame);
      const fHi = Math.min(TOTAL_FRAMES - 1, fLo + 1);
      const fFrac = exactFrame - fLo;

      if (a.started && fLo !== lastSyncedWindow) {
        lastSyncedWindow = fLo;
        syncSlidingWindow(fLo);
      }

      // 2) Earth emerges after "VENUE?" clears, runs 60fps optical-interpolated Earth Studio zoom
      const earthFadeIn = smoothstep(t, EARTH_APPEAR, EARTH_APPEAR + 1.15);
      const imgA = getFrame(fLo);
      const imgB = getFrame(fHi);
      const campusMix = smoothstep(t, CAMPUS_FADE_START, CAMPUS_FADE_END);

      if (earthFadeIn > 0.005 && imgA && campusMix < 0.995) {
        const refW = imgA.width || 1280;
        const refH = imgA.height || 720;
        const rect = getCoverRect(refW, refH, W, H);

        const baseGlobeR = rect.dh * 0.246;
        const preScale =
          t < ZOOM_START
            ? 0.22 + 0.78 * smoothstep(t, EARTH_APPEAR, ZOOM_START)
            : 1;
        const expandMix = smoothstep(t, ZOOM_START + 0.15, ZOOM_START + 1.45);
        const maxRadius = Math.hypot(W, H) * 0.65;
        const clipR = baseGlobeR * preScale * (1 - expandMix) + maxRadius * expandMix;

        if (expandMix < 0.98) {
          const haloR = baseGlobeR * preScale * 1.38;
          const haloAlpha = earthFadeIn * (1 - expandMix) * 0.52;
          const halo = ctx.createRadialGradient(
            cx,
            cy,
            baseGlobeR * preScale * 0.82,
            cx,
            cy,
            haloR
          );
          halo.addColorStop(0, `rgba(92, 168, 255, ${haloAlpha})`);
          halo.addColorStop(1, "rgba(92, 168, 255, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        if (expandMix < 0.995) {
          ctx.beginPath();
          ctx.arc(cx, cy, clipR, 0, Math.PI * 2);
          ctx.clip();
        }

        if (preScale < 0.999) {
          ctx.translate(cx, cy);
          ctx.scale(preScale, preScale);
          ctx.translate(-cx, -cy);
        }

        const earthOpacity = earthFadeIn * (1 - campusMix);
        // Sub-frame optical zoom interpolation removes micro-stepping between adjacent frames
        const opticalZoomSpan = expandMix > 0.4 ? 0.022 : 0;
        const scaleA = 1 + fFrac * opticalZoomSpan;
        ctx.save();
        if (scaleA > 1.0001) {
          ctx.translate(cx, cy);
          ctx.scale(scaleA, scaleA);
          ctx.translate(-cx, -cy);
        }
        ctx.globalAlpha = earthOpacity;
        ctx.drawImage(imgA, rect.dx, rect.dy, rect.dw, rect.dh);
        ctx.restore();

        if (imgB && imgB !== imgA && fFrac > 0.015) {
          const scaleB = 1 - (1 - fFrac) * opticalZoomSpan;
          ctx.save();
          if (scaleB < 0.9999) {
            ctx.translate(cx, cy);
            ctx.scale(scaleB, scaleB);
            ctx.translate(-cx, -cy);
          }
          ctx.globalAlpha = earthOpacity * fFrac;
          ctx.drawImage(imgB, rect.dx, rect.dy, rect.dw, rect.dh);
          ctx.restore();
        }

        ctx.restore();
      }

      // 3) Final reveal: Aerial front-view K.R. Mangalam University campus photo
      if (campusMix > 0.005 && CAMPUS_BMP) {
        const cRect = getCoverRect(
          CAMPUS_BMP.width || 1280,
          CAMPUS_BMP.height || 720,
          W,
          H
        );
        const cScale = 1.07 - 0.07 * smoothstep(t, CAMPUS_FADE_START, CAMPUS_FADE_END + 1.4);
        ctx.save();
        ctx.globalAlpha = campusMix;
        ctx.translate(cx, cy);
        ctx.scale(cScale, cScale);
        ctx.translate(-cx, -cy);
        ctx.drawImage(CAMPUS_BMP, cRect.dx, cRect.dy, cRect.dw, cRect.dh);
        ctx.restore();
      }

      // Soft radial vignette
      const viewAlpha = smoothstep(t, ZOOM_START + 0.3, ZOOM_START + 1.5) * 0.5;
      if (viewAlpha > 0.01) {
        const edge = ctx.createRadialGradient(
          cx,
          cy,
          Math.min(W, H) * 0.32,
          cx,
          cy,
          Math.max(W, H) * 0.78
        );
        edge.addColorStop(0, "rgba(0, 0, 0, 0)");
        edge.addColorStop(1, `rgba(4, 4, 6, ${viewAlpha})`);
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, W, H);
      }

      // 4) Rocket appears ONLY AFTER "VENUE?" passes through, then blasts straight toward Earth
      if (t >= ROCKET_START && t < ROCKET_END) {
        const flyP = clamp((t - ROCKET_START) / (ROCKET_END - ROCKET_START), 0, 1);
        const easedFly = smoothstep(t, ROCKET_START, ROCKET_END);
        const ry =
          H * 1.12 + (cy + H * 0.02 - H * 1.12) * easedFly + Math.sin(t * 10) * 1.1;
        const rScale = 0.96 - 0.8 * flyP;
        const rIn = smoothstep(t, ROCKET_START, ROCKET_START + 0.35);
        const rOut = 1 - smoothstep(t, ROCKET_END - 0.8, ROCKET_END);
        drawRocket(cx, ry, rScale, 1, rIn * rOut);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      cv.width = 1;
      cv.height = 1;
    };
  }, [isVisible]);

  if (!isVisible) {
    return null;
  }

  const transition = getPageTransition(delta);

  return (
    <section
      className="page-layer venue-page"
      aria-label="Venue"
      style={
        transition
          ? { opacity: transition.opacity }
          : undefined
      }
    >
      <canvas ref={canvasRef} className="venue-canvas" aria-hidden="true" />

      <div className="venue-center-title" ref={titleRef} aria-hidden="true">
        <PixelHeading text="VENUE?" />
      </div>

      <div className="venue-controls" ref={controlsRef}>
        <a
          href={VENUE_INFO.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="venue-pill-btn"
        >
          Open in Google Maps ↗
        </a>
        <button
          type="button"
          className="venue-pill-btn"
          onClick={handleReplay}
        >
          Replay ↺
        </button>
      </div>
    </section>
  );
}
