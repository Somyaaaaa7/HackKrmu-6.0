import { useEffect, useRef } from "react";
import { VENUE_INFO } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./VenuePage.css";

// Bundled Earth Studio zoom keyframes (src/assets/venue/footage/frame_000.jpg .. frame_059.jpg)
const FOOTAGE_GLOB = import.meta.glob("../assets/venue/footage/*.jpg", {
  eager: true,
  import: "default",
});
const FRAME_URLS = Object.keys(FOOTAGE_GLOB)
  .sort()
  .map((k) => FOOTAGE_GLOB[k]);
const TOTAL_FRAMES = FRAME_URLS.length || 60;

// Timeline (seconds) — tight pacing synced with Earth Studio's natural ease-in/out curve
const TITLE_ZOOM_START = 0.85; // Giant centered "VENUE?" starts rushing past camera
const TITLE_ZOOM_END = 2.45; // "VENUE?" has completely passed
const EARTH_APPEAR = 2.35; // Earth sphere emerges smoothly in space
const ROCKET_START = 2.45; // Rocket ONLY appears after flying completely through "VENUE?"
const ROCKET_END = 5.1; // Rocket enters Earth's atmosphere
const ZOOM_START = 4.3; // Smooth pixel-matched Google Earth zoom starts
const ZOOM_END = 9.5; // Reaches final satellite campus frame (frame_059) cleanly
const CAMPUS_FADE_START = 10.0; // Half-second (0.5s) pause on final satellite view before smooth campus reveal
const CAMPUS_FADE_END = 11.2; // Smooth dissolve + gentle zoom-settle onto K.R. Mangalam University hero photo

// Measured inter-frame optical scale factors (frame[i] -> frame[i+1]) from Google Earth Studio footage
// so consecutive keyframes overlap pixel-for-pixel during sub-frame interpolation (zero stepping/jitter)
const FRAME_SCALES = [
  1.005, 1.036, 1.048, 1.060, 1.084, 1.096, 1.108, 1.120, 1.132, 1.156,
  1.168, 1.180, 1.192, 1.204, 1.214, 1.228, 1.232, 1.240, 1.252, 1.256,
  1.264, 1.268, 1.274, 1.280, 1.288, 1.300, 1.300, 1.300, 1.300, 1.300,
  1.300, 1.300, 1.300, 1.300, 1.300, 1.300, 1.300, 1.300, 1.300, 1.288,
  1.288, 1.288, 1.288, 1.276, 1.276, 1.264, 1.252, 1.252, 1.252, 1.240,
  1.240, 1.228, 1.216, 1.216, 1.192, 1.180, 1.144, 1.108, 1.072,
];

const FRAMES_CACHE = new Map();
const FAILED_FRAMES = new Set();
let CAMPUS_BMP = null;
let campusLoading = false;
let streamActive = false;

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
      if (streamActive) {
        CAMPUS_BMP = bmp;
      } else if (bmp && typeof bmp.close === "function") {
        bmp.close();
      }
    })
    .catch(() => { })
    .finally(() => {
      campusLoading = false;
    });
}

// Stream keyframes strictly in order (0 -> TOTAL_FRAMES - 1) with bounded concurrency
// so Earth never skips/teleports to the final frame on slow mobile connections.
function startOrderedStream() {
  if (streamActive) return;
  streamActive = true;
  ensureCampusPhoto();

  let cursor = 0;
  const concurrency = 8;

  const pump = () => {
    if (!streamActive) return;
    while (cursor < TOTAL_FRAMES && (FRAMES_CACHE.has(cursor) || FAILED_FRAMES.has(cursor))) {
      cursor += 1;
    }
    if (cursor >= TOTAL_FRAMES) return;
    const idx = cursor++;
    const url = FRAME_URLS[idx];
    if (!url) {
      FAILED_FRAMES.add(idx);
      pump();
      return;
    }
    loadBitmap(url)
      .then((bmp) => {
        if (!streamActive) {
          if (bmp && typeof bmp.close === "function") bmp.close();
          return;
        }
        FRAMES_CACHE.set(idx, bmp);
      })
      .catch(() => {
        FAILED_FRAMES.add(idx);
      })
      .finally(() => {
        if (streamActive) pump();
      });
  };

  for (let w = 0; w < concurrency; w++) {
    pump();
  }
}

function releaseAllFrames() {
  streamActive = false;
  for (const [, bmp] of FRAMES_CACHE.entries()) {
    if (bmp && typeof bmp.close === "function") {
      bmp.close();
    }
  }
  FRAMES_CACHE.clear();
  FAILED_FRAMES.clear();
  if (CAMPUS_BMP && typeof CAMPUS_BMP.close === "function") {
    CAMPUS_BMP.close();
  }
  CAMPUS_BMP = null;
}

// Search ONLY backward so missing future frames NEVER skip ahead onto the final campus frame
function getFrameBackwardOnly(idx) {
  const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, idx));
  for (let d = clamped; d >= 0; d--) {
    if (FRAMES_CACHE.has(d)) return FRAMES_CACHE.get(d);
  }
  return null;
}

function isFrameBuffered(idx) {
  return FRAMES_CACHE.has(idx) || FAILED_FRAMES.has(idx);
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

export default function VenuePage({ progress = 0, totalPages = 10, onOpaqueChange }) {
  const canvasRef = useRef(null);
  const titleRef = useRef(null);
  const controlsRef = useRef(null);
  const animRef = useRef({ started: false, isReplaying: false, simTime: 0, lastNow: 0, opaqueReported: false });
  const isFocusedRef = useRef(false);

  // Page index 9 ("Venue")
  let delta = progress - 9;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  const isVisible = absDelta < 0.78;
  const isFocused = absDelta < 0.14;
  isFocusedRef.current = isFocused;
  const shouldPrewarm = progress >= 2.0 || isVisible;

  // Pre-warm keyframes early while browsing Sponsors..FAQ; release only near Home
  useEffect(() => {
    if (shouldPrewarm) {
      startOrderedStream();
    } else if (progress < 1.2) {
      releaseAllFrames();
    }
  }, [shouldPrewarm, progress]);

  // Start launch timeline ONLY once settled cleanly onto Venue
  useEffect(() => {
    if (!isVisible) {
      animRef.current.started = false;
      animRef.current.isReplaying = false;
      animRef.current.simTime = 0;
      animRef.current.lastNow = 0;
      if (animRef.current.opaqueReported) {
        animRef.current.opaqueReported = false;
        onOpaqueChange?.(false);
      }
      return;
    }
    startOrderedStream();
    if (isFocused && !animRef.current.started) {
      animRef.current.started = true;
      animRef.current.isReplaying = false;
      animRef.current.simTime = 0;
      animRef.current.lastNow = performance.now();
    }
  }, [isVisible, isFocused, onOpaqueChange]);

  const handleReplay = () => {
    startOrderedStream();
    if (animRef.current.opaqueReported) {
      animRef.current.opaqueReported = false;
      onOpaqueChange?.(false);
    }
    animRef.current.started = true;
    animRef.current.isReplaying = true;
    animRef.current.simTime = 0;
    animRef.current.lastNow = performance.now();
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
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "medium";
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

    let rafId = 0;
    const render = (now) => {
      const a = animRef.current;
      if (a.started) {
        const dt = a.lastNow ? clamp((now - a.lastNow) / 1000, 0, 0.05) : 0;
        a.lastNow = now;
        const candidateT = a.simTime + dt;

        // Buffer-gate during Earth zoom so frames ALWAYS play continuously without skipping
        let allowAdvance = true;
        if (candidateT > ZOOM_START && a.simTime < CAMPUS_FADE_END + 1.5) {
          const checkNorm = clamp((candidateT - ZOOM_START) / (ZOOM_END - ZOOM_START), 0, 1);
          const checkIdx = Math.floor(checkNorm * (TOTAL_FRAMES - 1));
          const checkHi = Math.min(TOTAL_FRAMES - 1, checkIdx + 1);
          const needCampus = candidateT >= CAMPUS_FADE_START ? Boolean(CAMPUS_BMP) : true;
          allowAdvance = isFrameBuffered(checkIdx) && isFrameBuffered(checkHi) && needCampus;
        }
        if (allowAdvance) {
          a.simTime = candidateT;
        }
      }
      const t = a.started ? a.simTime : 0;

      // 1) Giant centered "VENUE?" holds steady dead center (no flash-reset on focus!), then glides smoothly past camera
      if (titleRef.current) {
        if (t >= TITLE_ZOOM_END) {
          titleRef.current.style.opacity = "0";
          titleRef.current.style.visibility = "hidden";
        } else {
          const introAlpha = a.isReplaying ? smoothstep(t, 0.0, 0.35) : 1;
          const flyU = smoothstep(t, TITLE_ZOOM_START, TITLE_ZOOM_END);
          const scale = 1 + (Math.pow(7.2, Math.pow(flyU, 1.35)) - 1);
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

      // Linear playback of Google Earth Studio's own built-in ease-in/out curve avoids double-easing stutter
      const zoomNorm = clamp((t - ZOOM_START) / (ZOOM_END - ZOOM_START), 0, 1);
      const exactFrame = zoomNorm * (TOTAL_FRAMES - 1);
      const fLo = Math.floor(exactFrame);
      const fHi = Math.min(TOTAL_FRAMES - 1, fLo + 1);
      const fFrac = exactFrame - fLo;

      // 2) Earth emerges after "VENUE?" clears, runs pixel-aligned 60/120fps optical Earth Studio zoom
      const earthFadeIn = smoothstep(t, EARTH_APPEAR, EARTH_APPEAR + 1.0);
      const imgA = getFrameBackwardOnly(fLo);
      const imgB = FRAMES_CACHE.get(fHi) || null;
      const campusMix = CAMPUS_BMP ? smoothstep(t, CAMPUS_FADE_START, CAMPUS_FADE_END) : 0;

      if (earthFadeIn > 0.005 && imgA && campusMix < 0.995) {
        const refW = imgA.width || 1024;
        const refH = imgA.height || 576;
        const rect = getCoverRect(refW, refH, W, H);

        // Exact measured globe limb center (0.4914, 0.4868) & tight radius (0.236 * dh) prevents any dark rim around Earth
        const trueGlobeCx = rect.dx + rect.dw * 0.4914;
        const trueGlobeCy = rect.dy + rect.dh * 0.4868;
        const baseGlobeR = rect.dh * 0.236;
        const preScale =
          t < ZOOM_START
            ? 0.22 + 0.78 * smoothstep(t, EARTH_APPEAR, ZOOM_START)
            : 1;
        const expandMix = smoothstep(t, ZOOM_START + 0.06, ZOOM_START + 1.0);
        const nowOpaque = expandMix >= 0.992 && isFocusedRef.current;
        if (nowOpaque !== animRef.current.opaqueReported) {
          animRef.current.opaqueReported = nowOpaque;
          onOpaqueChange?.(nowOpaque);
        }
        const globeX = trueGlobeCx * (1 - expandMix) + cx * expandMix;
        const globeY = trueGlobeCy * (1 - expandMix) + cy * expandMix;
        const maxRadius = Math.hypot(W, H) * 0.65;

        if (expandMix < 0.98) {
          const scaledCenterX = cx + (globeX - cx) * preScale;
          const scaledCenterY = cy + (globeY - cy) * preScale;
          const scaledR = baseGlobeR * preScale;
          const haloR = scaledR * 1.32;
          const haloAlpha = earthFadeIn * (1 - expandMix) * 0.48;
          const halo = ctx.createRadialGradient(
            scaledCenterX,
            scaledCenterY,
            scaledR * 0.88,
            scaledCenterX,
            scaledCenterY,
            haloR
          );
          halo.addColorStop(0, `rgba(92, 168, 255, ${haloAlpha})`);
          halo.addColorStop(1, "rgba(92, 168, 255, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(scaledCenterX, scaledCenterY, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        if (preScale < 0.999) {
          ctx.translate(cx, cy);
          ctx.scale(preScale, preScale);
          ctx.translate(-cx, -cy);
        }

        if (expandMix < 0.995) {
          ctx.beginPath();
          ctx.arc(globeX, globeY, baseGlobeR * (1 - expandMix) + maxRadius * expandMix, 0, Math.PI * 2);
          ctx.clip();
        }

        const earthOpacity = earthFadeIn * (1 - campusMix);
        // True exponential optical zoom aligned with each keyframe pair (FRAME_SCALES[fLo]),
        // plus gentle forward push during the final satellite-to-campus crossfade
        const stepScale = FRAME_SCALES[fLo] ?? 1.05;
        const scaleA = Math.pow(stepScale, fFrac) * (1 + campusMix * 0.06);
        ctx.save();
        if (scaleA > 1.0001) {
          ctx.translate(cx, cy);
          ctx.scale(scaleA, scaleA);
          ctx.translate(-cx, -cy);
        }
        ctx.globalAlpha = earthOpacity;
        ctx.drawImage(imgA, rect.dx, rect.dy, rect.dw, rect.dh);
        ctx.restore();

        if (imgB && imgB !== imgA && fFrac > 0.01) {
          const scaleB = scaleA / stepScale;
          ctx.save();
          if (Math.abs(scaleB - 1) > 0.0001) {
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

      // 4) Rocket appears ONLY AFTER "VENUE?" passes through, then blasts straight toward Earth
      if (t >= ROCKET_START && t < ROCKET_END) {
        const flyP = clamp((t - ROCKET_START) / (ROCKET_END - ROCKET_START), 0, 1);
        const easedFly = smoothstep(t, ROCKET_START, ROCKET_END);
        const targetRocketY = cy + H * 0.01;
        const ry =
          H * 1.12 + (targetRocketY - H * 1.12) * easedFly + Math.sin(t * 10) * 1.1;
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
  }, [isVisible, onOpaqueChange]);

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
          ? { opacity: transition.opacity, transform: transition.transform }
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
