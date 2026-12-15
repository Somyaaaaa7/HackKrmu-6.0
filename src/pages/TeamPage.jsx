import { useEffect, useRef, useState } from "react";
import { CONVENORS, CO_CONVENORS, TEAM } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./TeamPage.css";

const ITEMS = [
  ...(CONVENORS.length ? [{ kind: "chapter", title: "CONVENORS" }] : []),
  ...CONVENORS.map((person, idx) => ({
    kind: "person",
    person,
    side: idx % 2 ? 1 : -1,
  })),
  ...(CO_CONVENORS.length ? [{ kind: "chapter", title: "CO-CONVENOR" }] : []),
  ...CO_CONVENORS.map((person, idx) => ({
    kind: "person",
    person,
    side: idx % 2 ? 1 : -1,
  })),
  ...(TEAM.length ? [{ kind: "chapter", title: "ORGANISING TEAM" }] : []),
  ...TEAM.map((person, idx) => ({
    kind: "person",
    person,
    side: idx % 2 ? 1 : -1,
  })),
];

const CHAPTER_INDICES = ITEMS.reduce((acc, item, idx) => {
  if (item.kind === "chapter") acc.push(idx);
  return acc;
}, []);

const N = ITEMS.length;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

function TeamStageInner({ deltaRef, initialFromNext, spaceScrollRef, interceptScrollRef, teamRef }) {
  const startIdx = N > 1 && initialFromNext ? N - 1 : 0;
  const flyRef = useRef({ target: startIdx, cur: startIdx, vel: 0, camX: 0 });
  const snapTimerRef = useRef(0);
  const mouseRef = useRef({ x: 0, y: 0 });
  const itemRefs = useRef([]);
  const bandRef = useRef(null);

  const [activeIndex, setActiveIndex] = useState(startIdx);

  const goToStep = (idx) => {
    clearTimeout(snapTimerRef.current);
    const clamped = Math.max(0, Math.min(N - 1, idx));
    const diff = clamped - flyRef.current.target;
    flyRef.current.target = clamped;
    if (spaceScrollRef?.current && Math.abs(diff) > 0.01) {
      spaceScrollRef.current.target += diff * 320;
    }
  };

  useEffect(() => {
    if (!teamRef) return undefined;
    teamRef.current = {
      count: N,
      stepTo: (idx) => goToStep(idx),
    };
    return () => {
      teamRef.current = null;
    };
  }, [teamRef]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (Math.abs(deltaRef.current) > 0.22) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goToStep(Math.round(flyRef.current.target) + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToStep(Math.round(flyRef.current.target) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deltaRef]);

  useEffect(() => {
    if (!interceptScrollRef) return undefined;

    const scheduleSnap = () => {
      clearTimeout(snapTimerRef.current);
      snapTimerRef.current = setTimeout(() => {
        flyRef.current.target = Math.max(0, Math.min(N - 1, Math.round(flyRef.current.target)));
      }, 170);
    };

    interceptScrollRef.current = (d) => {
      if (Math.abs(deltaRef.current) > 0.22 || N <= 1) return false;

      if (d > 0 && flyRef.current.target < N - 1 - 0.005) {
        flyRef.current.target = Math.min(N - 1, flyRef.current.target + d / 320);
        if (spaceScrollRef?.current) spaceScrollRef.current.target += d * 0.75;
        scheduleSnap();
        return true;
      }

      if (d < 0 && flyRef.current.target > 0.005) {
        flyRef.current.target = Math.max(0, flyRef.current.target + d / 320);
        if (spaceScrollRef?.current) spaceScrollRef.current.target += d * 0.75;
        scheduleSnap();
        return true;
      }

      return false;
    };

    return () => {
      clearTimeout(snapTimerRef.current);
      interceptScrollRef.current = null;
    };
  }, [deltaRef, interceptScrollRef, spaceScrollRef]);

  useEffect(() => {
    const onMove = (e) => {
      mouseRef.current = {
        x: e.clientX / window.innerWidth - 0.5,
        y: e.clientY / window.innerHeight - 0.5,
      };
    };
    window.addEventListener("pointermove", onMove);

    let last = performance.now();
    let rafId = 0;
    let lastActive = -1;

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const fly = flyRef.current;
      // Critically damped 2nd-order spring removes abrupt linear/exponential kick on slide changes & entry
      const acc = (fly.target - fly.cur) * 26 - fly.vel * 10.2;
      fly.vel += acc * dt;
      fly.cur += fly.vel * dt;

      const W = window.innerWidth;
      const H = window.innerHeight;
      const isNarrow = W < 760;
      const XO = isNarrow ? W * 0.05 : Math.min(340, W * 0.145);
      const { x: mx, y: my } = mouseRef.current;
      const tSec = now * 0.001;

      // Minimum distance from current scroll position to any chapter heading slide
      let minChapterDist = Infinity;
      for (let c = 0; c < CHAPTER_INDICES.length; c++) {
        const dist = Math.abs(fly.cur - CHAPTER_INDICES[c]);
        if (dist < minChapterDist) minChapterDist = dist;
      }
      // Smooth continuous reveal envelope (never pops abruptly)
      const chapterClear = smoothstep(0.28, 0.78, minChapterDist);

      itemRefs.current.forEach((el, i) => {
        if (!el) return;
        const item = ITEMS[i];
        const d = i - fly.cur;
        const absD = Math.abs(d);

        if (item.kind === "chapter") {
          if (absD >= 0.68) {
            el.style.visibility = "hidden";
            return;
          }
          const o = smoothstep(0.68, 0.08, absD);
          const scale = d < 0 ? 1 + -d * 0.32 : 1 - d * 0.24;
          const Z = -d * 240;
          const floatY = Math.sin(tSec * 1.1 + i) * 4;
          el.style.visibility = "visible";
          el.style.opacity = String(o);
          el.style.zIndex = "110";
          el.style.transform = `translate(-50%, -50%) translate3d(${(-mx * 10).toFixed(2)}px, ${(18 + floatY + my * 6).toFixed(2)}px, ${Z.toFixed(2)}px) scale(${scale.toFixed(3)})`;
          return;
        }

        // Strict multi-chapter separation: cards stay visible only while cursor is within their own chapter
        let ownChapterIdx = -1;
        let nextChapterIdx = Infinity;
        for (let c = 0; c < CHAPTER_INDICES.length; c++) {
          const ch = CHAPTER_INDICES[c];
          if (ch < i) {
            ownChapterIdx = ch;
          } else if (ch > i && nextChapterIdx === Infinity) {
            nextChapterIdx = ch;
          }
        }
        if (ownChapterIdx >= 0 && fly.cur < ownChapterIdx + 0.35) {
          el.style.visibility = "hidden";
          return;
        }
        if (nextChapterIdx < Infinity && fly.cur > nextChapterIdx - 0.35) {
          el.style.visibility = "hidden";
          return;
        }

        const maxAhead = isNarrow ? 1.35 : 2.4;
        const maxBehind = 0.8;
        if (chapterClear < 0.015 || d > maxAhead || d < -maxBehind) {
          el.style.visibility = "hidden";
          return;
        }

        const isCurrent = absD < 0.45;
        const rawOpacity =
          d > (isNarrow ? 0.8 : 1.55)
            ? smoothstep(maxAhead, isNarrow ? 0.8 : 1.55, d)
            : d < -0.32
              ? smoothstep(-maxBehind, -0.32, d)
              : 1;
        const o = rawOpacity * chapterClear;

        if (o < 0.015) {
          el.style.visibility = "hidden";
          return;
        }

        // Pure 3D Z-tunnel flight matching reference video with subtle zero-G float
        const side = item.side;
        const out = d < 0 ? -d : 0;
        const spreadFactor = d >= 0 ? Math.max(0.24, 1 - d * 0.36) : 1 + out * 1.45;
        const X = side * XO * spreadFactor - side * mx * 16;
        const Y = Math.sin(i * 1.7) * H * 0.025 + 22 + Math.sin(tSec * 0.9 + i * 1.4) * 5 + my * 10;
        const Z = -d * 1050;
        const RY = -side * (14 + out * 10) + mx * 4;

        el.style.visibility = "visible";
        el.style.opacity = String(o);
        el.style.zIndex = String(Math.round(100 - d * 25));
        el.style.pointerEvents = isCurrent ? "auto" : "none";
        el.classList.toggle("is-active", isCurrent);
        el.style.transform = `translate(-50%, -50%) translate3d(${X.toFixed(2)}px, ${Y.toFixed(2)}px, ${Z.toFixed(2)}px) rotateY(${RY.toFixed(2)}deg)`;
      });

      const ratio = N > 1 ? clamp01(fly.cur / (N - 1)) : 1;
      if (bandRef.current) {
        bandRef.current.style.transform = `translate3d(${(-ratio * 140).toFixed(1)}px, ${(ratio * 70).toFixed(1)}px, 0)`;
      }

      const k = Math.max(0, Math.min(N - 1, Math.round(fly.cur)));
      if (k !== lastActive) {
        lastActive = k;
        setActiveIndex(k);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className="tm-root">
      {/* Subtle diagonal light band */}
      <div ref={bandRef} className="tm-band" aria-hidden="true" />

      {/* Big Pixel Display Heading */}
      <header className="tm-header">
        <div className="section-pixel-heading">
          <PixelHeading text="MEET THE TEAM" />
        </div>
      </header>

      {/* 3D Perspective Stage: Chapter Breakthroughs + Full Person Cards */}
      <div className="tm-stage">
        {ITEMS.map((item, i) =>
          item.kind === "chapter" ? (
            <div
              key={`chapter-${item.title}-${i}`}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              className="tm-chapter"
            >
              <span className="tm-chapter-rule" aria-hidden="true" />
              <h2>{item.title}</h2>
              <span className="tm-chapter-rule" aria-hidden="true" />
            </div>
          ) : (
            <article
              key={`${item.person.name}-${i}`}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              className="tm-card"
            >
              <i className="tm-rd" aria-hidden="true" />
              <img className="tm-ph" src={item.person.photo} alt={item.person.name} loading="lazy" decoding="async" />
              <h3>{item.person.name}</h3>
              <p className="tm-rl">{item.person.role}</p>
              <div className="tm-lk">
                {item.person.linkedin ? (
                  <a href={item.person.linkedin} target="_blank" rel="noopener noreferrer">
                    LinkedIn &#8599;
                  </a>
                ) : null}
                {item.person.instagram ? (
                  <a href={item.person.instagram} target="_blank" rel="noopener noreferrer">
                    Instagram &#8599;
                  </a>
                ) : null}
              </div>
            </article>
          )
        )}
      </div>

      {/* Bottom Centered Arrow Navigation */}
      <div className="tm-nav-wrap">
        <button
          type="button"
          className="tm-step"
          onClick={() => goToStep(activeIndex - 1)}
          disabled={activeIndex <= 0}
          aria-label="Previous team slide"
        >
          &larr;
        </button>
        <button
          type="button"
          className="tm-step"
          onClick={() => goToStep(activeIndex + 1)}
          disabled={activeIndex >= N - 1}
          aria-label="Next team slide"
        >
          &rarr;
        </button>
      </div>
    </div>
  );
}

export default function TeamPage({
  progress = 0,
  totalPages = 9,
  spaceScrollRef,
  interceptScrollRef,
  teamRef,
}) {
  // Page index 7 ("Our Team")
  let delta = progress - 7;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const deltaRef = useRef(delta);
  deltaRef.current = delta;

  const absDelta = Math.abs(delta);
  if (absDelta >= 0.78) {
    return null;
  }

  const transitionStyle = getPageTransition(delta);

  return (
    <section className="team-page" style={transitionStyle} aria-label="Meet The Team">
      <TeamStageInner
        deltaRef={deltaRef}
        initialFromNext={delta > 0.15}
        spaceScrollRef={spaceScrollRef}
        interceptScrollRef={interceptScrollRef}
        teamRef={teamRef}
      />
    </section>
  );
}
