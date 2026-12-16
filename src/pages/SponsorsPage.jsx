import { useEffect, useRef } from "react";
import { ORBIT_SPONSORS, PAID_SPONSORS, SPONSORS_CTA_URL, resolveSponsorLogo } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./SponsorsPage.css";

const SMIN = 0.8;
const TAU = Math.PI * 2;
const BELT_U = 0.445;
const NROCK = 90;

/* Eight real solar system planets: name, partner capacity, normalized spacing, scale, tint, glow */
const PLANETS = [
  { n: "Mercury", c: 1, u: 0, s: 0.9, bg: "#d6d1cb", g: "rgba(190,185,180,.5)" },
  { n: "Venus", c: 1, u: 0.12, s: 0.95, bg: "#f2d9a6", g: "rgba(255,215,140,.55)" },
  { n: "Earth", c: 2, u: 0.23, s: 1, bg: "#cfe6ff", g: "rgba(90,170,255,.7)" },
  { n: "Mars", c: 2, u: 0.34, s: 0.9, bg: "#f3c2a6", g: "rgba(255,110,70,.6)" },
  {
    n: "Jupiter",
    c: 2,
    u: 0.55,
    s: 1.15,
    bg: "repeating-linear-gradient(172deg,#f1dcb9 0 7px,#d9b489 7px 12px,#ead2ad 12px 17px)",
    g: "rgba(230,170,110,.6)",
  },
  {
    n: "Saturn",
    c: 3,
    u: 0.7,
    s: 1.1,
    bg: "repeating-linear-gradient(176deg,#f7e8b8 0 8px,#e6cf90 8px 13px)",
    g: "rgba(245,215,130,.6)",
  },
  { n: "Uranus", c: 3, u: 0.85, s: 1.05, bg: "#c9f1f0", g: "rgba(120,230,230,.6)" },
  { n: "Neptune", c: 2, u: 1, s: 1.05, bg: "#c3d3ff", g: "rgba(90,120,255,.7)" },
];

function scl(th) {
  return SMIN + ((1 - SMIN) * (Math.sin(th) + 1)) / 2;
}

function SponsorsOrbitStage() {
  const stageRef = useRef(null);
  const coreRef = useRef(null);
  const planetRefs = useRef([]);
  const pausedRef = useRef(false);

  useEffect(() => {
    const stage = stageRef.current;
    const core = coreRef.current;
    if (!stage || !core) return undefined;

    const N = ORBIT_SPONSORS.length;
    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0;
    let H = 0;
    let rings = [];
    let rocks = [];

    const layout = () => {
      W = stage.clientWidth || 320;
      const vh = window.innerHeight || 720;
      const parent = stage.closest(".sponsors-container") || stage.parentElement;
      const pageEl = stage.closest(".sponsors-page");
      const pageCs = pageEl ? getComputedStyle(pageEl) : null;
      const contCs = parent ? getComputedStyle(parent) : null;
      const wrapCs = stage.parentElement ? getComputedStyle(stage.parentElement) : null;
      const padV =
        (parseFloat(pageCs?.paddingTop) || 14) + (parseFloat(pageCs?.paddingBottom) || 14);
      const rowGap = parseFloat(contCs?.rowGap || contCs?.gap) || 10;
      const wrapMt = parseFloat(wrapCs?.marginTop) || 0;
      const children = parent ? Array.from(parent.children) : [];
      const siblingsH = children.reduce(
        (sum, ch) => (ch.contains(stage) ? sum : sum + ch.offsetHeight),
        0
      );
      const totalGaps = rowGap * Math.max(0, children.length - 1) + wrapMt;
      const availH = Math.max(88, vh - siblingsH - padV - totalGaps - 34);

      const d =
        W < 600
          ? Math.min(46, Math.max(30, W * 0.115))
          : vh <= 540
            ? Math.min(38, Math.max(24, availH / 5.8))
            : Math.min(52, Math.max(34, Math.min(W / 18, availH / 7.4)));

      const maxRyByH = Math.max(26, (availH - d * 1.56 - 10) / 2);
      const coreD = Math.min(
        d * (W < 600 ? 1.75 : 1.95),
        W * 0.22,
        Math.max(42, maxRyByH * 0.72)
      );

      const rx0 = Math.max(coreD / 2 + d * 0.65, W * 0.085);
      const rxMax = Math.max(rx0 + 48, W / 2 - d * 0.72 - 8);
      const tilt = W < 600 ? 1.45 : 0.6;
      const ryMax = Math.min(rxMax * tilt, maxRyByH);
      const ry0 = Math.min(ryMax - 20, Math.max(coreD / 2 + d * 0.42, ryMax * 0.28));

      H = Math.round(2 * (ryMax + d * 0.76) + 10);
      stage.style.height = `${H}px`;

      stage.querySelectorAll(".sp-ring,.sp-rock").forEach((el) => el.remove());
      rings = [];
      rocks = [];

      let idx = 0;
      const els = planetRefs.current.slice(0, N);
      const baseTotal = PLANETS.reduce((s, p) => s + p.c, 0);
      const counts = PLANETS.map((p) => p.c);
      for (let rem = Math.max(0, N - baseTotal), rIdx = PLANETS.length - 1; rem > 0; rem--) {
        counts[rIdx] += 1;
        rIdx = rIdx > 2 ? rIdx - 1 : PLANETS.length - 1;
      }

      PLANETS.forEach((P, i) => {
        const rx = rx0 + (rxMax - rx0) * P.u;
        const ry = ry0 + (ryMax - ry0) * P.u;
        const ringEl = document.createElement("div");
        ringEl.className = "sp-ring";
        ringEl.style.width = `${2 * rx}px`;
        ringEl.style.height = `${2 * ry}px`;
        ringEl.style.left = `${W / 2 - rx}px`;
        ringEl.style.top = `${H / 2 - ry}px`;
        stage.insertBefore(ringEl, core);

        const sz = d * P.s;
        const cap = counts[i];
        const items = els.slice(idx, idx + cap);
        idx += cap;

        items.forEach((el) => {
          if (!el) return;
          const label = el.title || "";
          const hasSpace = /\s/.test(label);
          const longestWord = label.split(/\s+/).reduce((m, w) => Math.max(m, w.length), 0);
          const fsByHeight = sz * 0.145;
          const fsByWord = (sz * 0.86) / Math.max(4.5, longestWord * 0.56);
          const fs = hasSpace
            ? Math.max(6.8, Math.min(fsByHeight, fsByWord * 1.15))
            : Math.max(6.4, Math.min(fsByHeight, fsByWord));

          el.dataset.d = String(sz);
          el.style.width = `${sz}px`;
          el.style.height = `${sz}px`;
          el.style.fontSize = `${fs}px`;
          el.style.background = P.bg;
          el.style.setProperty("--pg", P.g);
        });

        /* Kepler-style angular velocity: inner planets orbit faster */
        rings.push({
          rx,
          ry,
          items,
          speed: 0.0009 / Math.pow(1 + P.u * 5, 1.5),
          ph: i * 1.9,
        });
      });

      const rbRx = rx0 + (rxMax - rx0) * BELT_U;
      const rbRy = ry0 + (ryMax - ry0) * BELT_U;
      const widRx = (rxMax - rx0) * 0.05;
      const widRy = (ryMax - ry0) * 0.05;
      for (let k = 0; k < NROCK; k++) {
        const rEl = document.createElement("div");
        const size = 1 + Math.random() * 1.8;
        const jitter = (Math.random() - 0.5) * 2;
        rEl.className = "sp-rock";
        rEl.style.width = `${size}px`;
        rEl.style.height = `${size}px`;
        rEl.style.opacity = (0.35 + Math.random() * 0.5).toFixed(2);
        stage.insertBefore(rEl, core);
        rocks.push({
          el: rEl,
          a: Math.random() * TAU,
          rx: rbRx + jitter * widRx,
          ry: rbRy + jitter * widRy,
        });
      }

      core.style.width = `${coreD}px`;
      core.style.height = `${coreD}px`;
      core.style.margin = `${-coreD / 2}px 0 0 ${-coreD / 2}px`;
      core.style.fontSize = `${Math.max(6.4, coreD * 0.095)}px`;
    };

    let disposed = false;
    layout();
    const rafLayout = requestAnimationFrame(() => !disposed && layout());
    document.fonts?.ready?.then(() => !disposed && layout());
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(layout) : null;
    ro?.observe(stage);
    if (stage.parentElement) ro?.observe(stage.parentElement);
    const containerEl = stage.closest(".sponsors-container");
    if (containerEl && containerEl !== stage.parentElement) ro?.observe(containerEl);
    window.addEventListener("resize", layout);

    let angle = 0;
    let last = performance.now();
    let rafId = 0;

    const frame = (now) => {
      const dt = Math.min(now - last, 50);
      last = now;
      if (!pausedRef.current && !reduce) angle += dt;

      rings.forEach((g) => {
        const len = g.items.length || 1;
        g.items.forEach((el, j) => {
          if (!el) return;
          const d = Number(el.dataset.d) || 34;
          const th = g.ph + (j / len) * TAU + angle * g.speed;
          const sn = Math.sin(th);
          const x = W / 2 + Math.cos(th) * g.rx - d / 2;
          const y = H / 2 + sn * g.ry - d / 2;
          el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scl(th).toFixed(3)})`;
          el.style.zIndex = String(sn > 0 ? 30 + Math.round(sn * 10) : 10 + Math.round((sn + 1) * 5));
          el.style.opacity = (0.78 + (0.22 * (sn + 1)) / 2).toFixed(2);
          const lx = -Math.cos(th) * g.rx;
          const ly = -sn * g.ry;
          const mag = Math.hypot(lx, ly) || 1;
          el.style.setProperty("--hx", `${(50 + (36 * lx) / mag).toFixed(1)}%`);
          el.style.setProperty("--hy", `${(50 + (36 * ly) / mag).toFixed(1)}%`);
        });
      });

      rocks.forEach((k) => {
        const th = k.a + angle * 0.00032;
        const x = W / 2 + Math.cos(th) * k.rx;
        const y = H / 2 + Math.sin(th) * k.ry;
        k.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      });

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafLayout);
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", layout);
    };
  }, []);

  return (
    <div className="sp-orbit-wrap">
      <div className="sp-orbit-stage" ref={stageRef}>
        <div className="sp-core" ref={coreRef}>
          PREVIOUS
          <br />
          SPONSORS
        </div>

        {ORBIT_SPONSORS.map((partner, i) => {
          const logoUrl = resolveSponsorLogo(partner.logo);
          const hasLink = partner.url && partner.url !== "#";
          return (
            <a
              key={`${partner.name}-${i}`}
              ref={(el) => {
                planetRefs.current[i] = el;
              }}
              className={`sp-planet ${logoUrl ? "is-logo" : ""}`}
              href={hasLink ? partner.url : undefined}
              target={hasLink ? "_blank" : undefined}
              rel={hasLink ? "noopener noreferrer" : undefined}
              title={partner.name}
              onMouseEnter={() => {
                pausedRef.current = true;
              }}
              onMouseLeave={() => {
                pausedRef.current = false;
              }}
              onFocus={() => {
                pausedRef.current = true;
              }}
              onBlur={() => {
                pausedRef.current = false;
              }}
            >
              {logoUrl ? (
                <img src={logoUrl} alt={partner.name} loading="lazy" decoding="async" />
              ) : (
                <span>{partner.name}</span>
              )}
            </a>
          );
        })}
      </div>
    </div>
  );
}

export default function SponsorsPage({ progress = 0, totalPages = 10 }) {
  // Page index 2 ("Sponsors")
  let delta = progress - 2;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  if (absDelta >= 0.78) {
    return null;
  }

  const transitionStyle = getPageTransition(delta);

  return (
    <section className="sponsors-page" style={transitionStyle} aria-label="Our Trusted Partners">
      <div className="sponsors-container">
        <div className="sponsors-header">
          <div className="section-pixel-heading">
            <PixelHeading text="SPONSORS" />
          </div>
          <p className="sponsors-sub">The crew that made this mission possible</p>
        </div>

        <div className="sp-paid-row">
          {PAID_SPONSORS.map((sp, idx) => {
            const logoUrl = resolveSponsorLogo(sp.logo);
            return (
              <a
                key={`${sp.name}-${idx}`}
                className="sp-paid-card"
                href={sp.url || undefined}
                target={sp.url ? "_blank" : undefined}
                rel={sp.url ? "noopener noreferrer" : undefined}
              >
                {logoUrl ? (
                  <img src={logoUrl} alt={sp.name} loading="lazy" decoding="async" />
                ) : (
                  <span>{sp.name}</span>
                )}
              </a>
            );
          })}
        </div>

        <SponsorsOrbitStage />

        <div className="partner-deck-wrap">
          <button
            type="button"
            className="partner-deck-pill"
            onClick={() => window.open(SPONSORS_CTA_URL, "_blank", "noopener,noreferrer")}
          >
            <span className="corner-tick tl" aria-hidden="true" />
            <span className="corner-tick tr" aria-hidden="true" />
            <span className="corner-tick bl" aria-hidden="true" />
            <span className="corner-tick br" aria-hidden="true" />
            <span>Become a Sponsor</span>
            <span aria-hidden="true">&#8599;</span>
          </button>
        </div>
      </div>
    </section>
  );
}
