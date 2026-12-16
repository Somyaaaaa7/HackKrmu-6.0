import { useEffect, useRef, useState } from "react";
import { CONVENORS, CO_CONVENORS, TEAM } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./TeamPage.css";

const ITEMS = [
  ...(CONVENORS.length
    ? [
        { kind: "chapter", title: "CONVENORS" },
        { kind: "pair", title: "CONVENORS", members: CONVENORS },
      ]
    : []),
  ...(CO_CONVENORS.length
    ? [
        { kind: "chapter", title: "CO-CONVENOR" },
        { kind: "solo", title: "CO-CONVENOR", members: CO_CONVENORS },
      ]
    : []),
  ...(TEAM.length
    ? [
        { kind: "chapter", title: "ORGANISING TEAM" },
        { kind: "quad", title: "ORGANISING TEAM", members: TEAM },
      ]
    : []),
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

function TeamMemberCard({ person, compact = false, setCardRef }) {
  return (
    <article ref={setCardRef} className={`tm-card ${compact ? "is-compact" : ""}`}>
      <i className="tm-rd" aria-hidden="true" />
      <img
        className="tm-ph"
        src={person.photo}
        alt={person.name}
        loading="lazy"
        decoding="async"
      />
      <h3>{person.name}</h3>
      <p className="tm-rl">{person.role}</p>
      {person.phone ? (
        <a className="tm-tel" href={`tel:${person.phone.replace(/\s+/g, "")}`}>
          {person.phone}
        </a>
      ) : null}
      <div className="tm-lk">
        {person.linkedin ? (
          <a href={person.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn &#8599;
          </a>
        ) : null}
        {person.instagram ? (
          <a href={person.instagram} target="_blank" rel="noopener noreferrer">
            Instagram &#8599;
          </a>
        ) : null}
      </div>
    </article>
  );
}

function TeamStageInner({ deltaRef, initialFromNext, spaceScrollRef, interceptScrollRef, teamRef }) {
  const startIdx = N > 1 && initialFromNext ? N - 1 : 0;
  const flyRef = useRef({ target: startIdx, cur: startIdx, vel: 0 });
  const snapTimerRef = useRef(0);
  const mouseRef = useRef({ x: 0, y: 0 });
  const itemRefs = useRef([]);
  const childCardRefs = useRef(ITEMS.map(() => []));
  const bandRef = useRef(null);

  const [activeIndex, setActiveIndex] = useState(startIdx);

  const goToStep = (idx) => {
    clearTimeout(snapTimerRef.current);
    const clamped = Math.max(0, Math.min(N - 1, idx));
    const diff = clamped - flyRef.current.target;
    flyRef.current.target = clamped;
    if (spaceScrollRef?.current && Math.abs(diff) > 0.01) {
      spaceScrollRef.current.target += diff * 360;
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
        flyRef.current.target = Math.min(N - 1, flyRef.current.target + d / 360);
        if (spaceScrollRef?.current) spaceScrollRef.current.target += d * 0.75;
        scheduleSnap();
        return true;
      }

      if (d < 0 && flyRef.current.target > 0.005) {
        flyRef.current.target = Math.max(0, flyRef.current.target + d / 360);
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
      const acc = (fly.target - fly.cur) * 26 - fly.vel * 10.2;
      fly.vel += acc * dt;
      fly.cur += fly.vel * dt;

      const { x: mx, y: my } = mouseRef.current;
      const tSec = now * 0.001;
      const pageExitBoost = deltaRef.current > 0 ? Math.min(1.1, deltaRef.current * 1.45) : 0;

      let minChapterDist = Infinity;
      for (let c = 0; c < CHAPTER_INDICES.length; c++) {
        const dist = Math.abs(fly.cur - CHAPTER_INDICES[c]);
        if (dist < minChapterDist) minChapterDist = dist;
      }
      const chapterClear = smoothstep(0.28, 0.72, minChapterDist);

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
          const scale = d < 0 ? 1 + -d * 0.36 : 1 - d * 0.24;
          const Z = -d * 260;
          const floatY = Math.sin(tSec * 1.1 + i) * 4;
          el.style.visibility = "visible";
          el.style.opacity = String(o);
          el.style.zIndex = "110";
          el.style.transform = `translate(-50%, -50%) translate3d(${(-mx * 10).toFixed(2)}px, ${(floatY + my * 6).toFixed(2)}px, ${Z.toFixed(2)}px) scale(${scale.toFixed(3)})`;
          return;
        }

        const out = d < 0 ? -d : i === N - 1 ? pageExitBoost : 0;
        const inFrontFade = d > 0 ? smoothstep(0.95, 0.16, d) : smoothstep(0.75, 0.06, out);
        const o = inFrontFade * chapterClear;

        if (o < 0.015 || d > 1.05 || out > 0.85) {
          el.style.visibility = "hidden";
          return;
        }

        const isCurrent = absD < 0.35 && out < 0.2;
        const baseZ = d >= 0 ? -d * 980 : out * 480;
        const Z = i === N - 1 && pageExitBoost > 0 ? pageExitBoost * 460 : baseZ;
        const floatY = Math.sin(tSec * 0.9 + i * 1.3) * 4;
        const offY = item.kind === "quad" ? 16 : 14;

        el.style.visibility = "visible";
        el.style.opacity = String(o);
        el.style.zIndex = String(Math.round(100 - absD * 20));
        el.style.pointerEvents = isCurrent ? "auto" : "none";
        el.style.transform = `translate(-50%, -50%) translate3d(${(-mx * 14).toFixed(2)}px, ${(offY + floatY + my * 8).toFixed(2)}px, ${Z.toFixed(2)}px)`;

        // Radial center fly-through separation: cards part smoothly around the center as camera travels between them
        const cards = childCardRefs.current[i] || [];
        cards.forEach((cardEl, idx) => {
          if (!cardEl) return;
          cardEl.classList.toggle("is-active", isCurrent);
          if (item.kind === "pair") {
            const sx = idx % 2 === 0 ? -1 : 1;
            const spread = out * 260;
            cardEl.style.transform =
              spread > 0.5
                ? `translate3d(${(sx * spread).toFixed(1)}px, 0, 0) rotateY(${(-sx * out * 18).toFixed(1)}deg)`
                : "none";
          } else if (item.kind === "quad") {
            const isHorizontalQuad = window.innerWidth > 959 && window.innerHeight > 540;
            if (isHorizontalQuad) {
              // 1x4 desktop row: left 2 glide left, right 2 glide right so camera zooms right through the center
              const sx = idx < 2 ? -1 : 1;
              const spreadX = out * (idx === 0 || idx === 3 ? 340 : 230);
              cardEl.style.transform =
                out > 0.005
                  ? `translate3d(${(sx * spreadX).toFixed(1)}px, 0, 0) rotateY(${(-sx * out * 18).toFixed(1)}deg)`
                  : "none";
            } else {
              const sx = idx % 2 === 0 ? -1 : 1;
              const sy = idx < 2 ? -1 : 1;
              const spreadX = out * 240;
              const spreadY = out * 140;
              cardEl.style.transform =
                out > 0.005
                  ? `translate3d(${(sx * spreadX).toFixed(1)}px, ${(sy * spreadY).toFixed(1)}px, 0)`
                  : "none";
            }
          } else {
            cardEl.style.transform = out > 0.005 ? `scale(${(1 + out * 0.35).toFixed(3)})` : "none";
          }
        });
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
  }, [deltaRef]);

  return (
    <div className="tm-root">
      <div className="tm-band" ref={bandRef} aria-hidden="true" />

      <div className="tm-header">
        <div className="section-pixel-heading">
          <PixelHeading text="MEET THE TEAM" />
        </div>
      </div>

      <div className="tm-stage">
        {ITEMS.map((item, i) => {
          if (item.kind === "chapter") {
            return (
              <div
                key={`ch-${item.title}-${i}`}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                className="tm-chapter"
              >
                <div className="tm-chapter-rule" aria-hidden="true" />
                <div className="tm-chapter-word">
                  <PixelHeading text={item.title} />
                </div>
                <div className="tm-chapter-rule" aria-hidden="true" />
              </div>
            );
          }

          return (
            <div
              key={`grp-${item.kind}-${i}`}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              className={`tm-group tm-group--${item.kind}`}
            >
              {item.members.map((person, mIdx) => (
                <TeamMemberCard
                  key={`${person.name}-${mIdx}`}
                  person={person}
                  compact={item.kind === "quad"}
                  setCardRef={(el) => {
                    if (!childCardRefs.current[i]) childCardRefs.current[i] = [];
                    childCardRefs.current[i][mIdx] = el;
                  }}
                />
              ))}
            </div>
          );
        })}
      </div>

      <div className="tm-nav-wrap">
        <button
          type="button"
          className="tm-step"
          onClick={() => goToStep(activeIndex - 1)}
          disabled={activeIndex <= 0}
          aria-label="Previous team view"
        >
          &larr;
        </button>
        <button
          type="button"
          className="tm-step"
          onClick={() => goToStep(activeIndex + 1)}
          disabled={activeIndex >= N - 1}
          aria-label="Next team view"
        >
          &rarr;
        </button>
      </div>
    </div>
  );
}

export default function TeamPage({
  progress = 0,
  totalPages = 10,
  spaceScrollRef,
  interceptScrollRef,
  teamRef,
}) {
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
