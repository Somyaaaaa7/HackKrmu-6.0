import { useCallback, useEffect, useRef, useState } from "react";
import { PRIZES, PRIZE_POOL, TRACK_PRIZES_INFO } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./PrizesPage.css";

const fmtINR = (n) => n.toLocaleString("en-IN");

function animateCounter(el, target, durationMs, suffix = "", formatter = fmtINR, onComplete) {
  if (!el) return () => {};
  let raf = 0;
  const start = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - start) / durationMs);
    const val = Math.round(target * (1 - Math.pow(1 - k, 3)));
    el.textContent = formatter(val) + (k >= 1 && suffix ? suffix : "");
    if (k < 1) {
      raf = requestAnimationFrame(step);
    } else {
      onComplete?.();
    }
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

function PrizesStageInner({ prizeRef }) {
  const tagRef = useRef(null);
  const tagLRef = useRef(null);
  const tagARef = useRef(null);
  const poolValRef = useRef(null);
  const flashRef = useRef(null);
  const hintRef = useRef(null);
  const noteRef = useRef(null);
  const labelRefs = useRef([]);
  const labelValRefs = useRef([]);
  const squareRefs = useRef([]);
  const timersRef = useRef([]);
  const cancelCountsRef = useRef([]);

  const [isBroken, setIsBroken] = useState(false);
  const [clicks, setClicks] = useState(0);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    cancelCountsRef.current.forEach((fn) => fn?.());
    cancelCountsRef.current = [];
  }, []);

  const after = useCallback((fn, ms) => {
    timersRef.current.push(setTimeout(fn, ms));
  }, []);

  const triggerReplay = useCallback(() => {
    if (!prizeRef?.current) return;
    prizeRef.current.replayNonce = (prizeRef.current.replayNonce || 0) + 1;
  }, [prizeRef]);

  useEffect(() => {
    const ctrl = prizeRef?.current;
    if (!ctrl) return undefined;

    ctrl.dom = {
      tag: tagRef.current,
      tagL: tagLRef.current,
      tagA: tagARef.current,
      labels: labelRefs.current,
    };

    const triggerFlash = (alpha, ms) => {
      const fl = flashRef.current;
      if (!fl) return;
      fl.style.transition = "none";
      fl.style.opacity = String(alpha);
      requestAnimationFrame(() => {
        fl.style.transition = `opacity ${ms}ms ease-out`;
        fl.style.opacity = "0";
      });
    };

    ctrl.onFlash = triggerFlash;
    ctrl.triggerClick = () => {
      if (ctrl.broken) return;
      const next = Math.min(6, (ctrl.clicks || 0) + 1);
      ctrl.clicks = next;
      setClicks(next);
    };

    ctrl.onReset = () => {
      clearScheduled();
      setIsBroken(false);
      setClicks(0);
      if (tagRef.current) tagRef.current.style.opacity = "0";
      if (poolValRef.current) poolValRef.current.textContent = "0";
      if (hintRef.current) hintRef.current.style.opacity = "1";
      if (noteRef.current) noteRef.current.classList.remove("on");
      squareRefs.current.forEach((sq) => sq && sq.classList.remove("l"));
      labelRefs.current.forEach((lab) => lab && lab.classList.remove("on"));
      labelValRefs.current.forEach((valEl) => valEl && (valEl.textContent = "0"));

      after(() => {
        cancelCountsRef.current.push(
          animateCounter(poolValRef.current, PRIZE_POOL, 2050, "+", fmtINR, () => {
            if (prizeRef?.current && !prizeRef.current.broken && (prizeRef.current.clicks || 0) === 0) {
              prizeRef.current.shake = Math.max(prizeRef.current.shake || 0, 1.25);
              triggerFlash(0.24, 520);
            }
          })
        );
      }, 150);
    };

    ctrl.onBreak = () => {
      setIsBroken(true);
      if (hintRef.current) hintRef.current.style.opacity = "0";
      triggerFlash(0.9, 900);

      // Reveal 3rd -> 2nd -> 1st prize sequentially with slam + flash + camera shake
      [2, 1, 0].forEach((idx, order) => {
        after(() => {
          labelRefs.current[idx]?.classList.add("on");
          if (prizeRef?.current) {
            prizeRef.current.shake = Math.max(prizeRef.current.shake || 0, 0.8);
          }
          triggerFlash(0.08, 300);
          cancelCountsRef.current.push(
            animateCounter(labelValRefs.current[idx], PRIZES[idx].amount, 1200, "")
          );
        }, 1200 + order * 400);
      });

      // Reveal 5 Track Prizes bar + sequentially light 5 pixel squares
      after(() => {
        noteRef.current?.classList.add("on");
        for (let k = 0; k < TRACK_PRIZES_INFO.count; k++) {
          after(() => {
            squareRefs.current[k]?.classList.add("l");
          }, k * 160);
        }
      }, 3400);
    };

    ctrl.active = true;
    ctrl.replayNonce = (ctrl.replayNonce || 0) + 1;

    const onKeyDown = (e) => {
      if (e.key === "r" || e.key === "R") {
        triggerReplay();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearScheduled();
      ctrl.active = false;
      ctrl.onReset = null;
      ctrl.onBreak = null;
      ctrl.onFlash = null;
      ctrl.dom = null;
    };
  }, [prizeRef, after, clearScheduled, triggerReplay]);

  const handleStageClick = (e) => {
    if (e.target.closest(".pz-replay")) return;
    if (prizeRef?.current && !isBroken) {
      const next = Math.min(6, (prizeRef.current.clicks || 0) + 1);
      prizeRef.current.clicks = next;
      setClicks(next);
    }
  };

  return (
    <div className="pz-stage" onPointerUp={handleStageClick}>
      <div className="pz-header">
        <div className="section-pixel-heading section-pixel-heading--prizes">
          <PixelHeading text="PRIZES" />
        </div>
      </div>

      <div ref={flashRef} className="pz-flash" aria-hidden="true" />

      {/* Incoming Prize Pool label projected onto the main asteroid */}
      <div ref={tagRef} className="pz-pool-tag" aria-live="polite">
        <div ref={tagLRef} className="pz-pool-l">PRIZE POOL</div>
        <div ref={tagARef} className="pz-pool-a">
          <span className="pz-cur">&#8377;</span>
          <span ref={poolValRef}>0</span>
        </div>
      </div>

      {/* 3 Shattered Chunk Prize Labels */}
      {PRIZES.map((p, idx) => (
        <div
          key={p.rank}
          ref={(el) => {
            labelRefs.current[idx] = el;
          }}
          className={`pz-chunk ${p.big ? "big" : ""}`}
        >
          <span className="pz-chunk-rank">{p.rank}</span>
          <b>
            <span className="pz-cur">&#8377;</span>
            <span
              ref={(el) => {
                labelValRefs.current[idx] = el;
              }}
            >
              0
            </span>
          </b>
        </div>
      ))}

      {/* Bottom 5 Track Prizes Banner */}
      <div ref={noteRef} className="pz-note">
        <div>
          <span className="pz-sq" aria-hidden="true">
            {Array.from({ length: TRACK_PRIZES_INFO.count }, (_, k) => (
              <i
                key={k}
                ref={(el) => {
                  squareRefs.current[k] = el;
                }}
              />
            ))}
          </span>
          <span>{TRACK_PRIZES_INFO.label}</span>
          <em>&bull;</em>
          <span>{TRACK_PRIZES_INFO.each}</span>
        </div>
      </div>

      <div ref={hintRef} className="pz-hint">
        {clicks === 0
          ? "(Click the asteroid 6 times to crack it open)"
          : `(Crack the asteroid open • ${clicks} / 6)`}
      </div>

      <button type="button" className="pz-replay" onClick={triggerReplay}>
        Replay
      </button>
    </div>
  );
}

export default function PrizesPage({ progress = 0, totalPages = 9, prizeRef }) {
  // Page index 6 ("Prizes")
  let delta = progress - 6;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  if (absDelta >= 0.78) {
    return null;
  }

  const transitionStyle = getPageTransition(delta);

  return (
    <section className="prizes-page" style={transitionStyle} aria-label="Hackathon Prizes">
      <PrizesStageInner prizeRef={prizeRef} />
    </section>
  );
}
