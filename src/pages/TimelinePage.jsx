import { useEffect, useRef, useState } from "react";
import { TIMELINE_DAYS } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./TimelinePage.css";

const GAP = 120;
const TOP = 100;
const BOT = 150;
const RH = 44;

const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

const spawnRing = (node) => {
  if (!node) return;
  const r = document.createElement("div");
  r.className = "rt-ring";
  node.appendChild(r);
  setTimeout(() => r.remove(), 950);
};

function RocketTimelineInner({ scroll, days, timelineRef }) {
  const [day, setDay] = useState(0);
  const [k, setK] = useState(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  const stage = useRef(null);
  const track = useRef(null);
  const base = useRef(null);
  const fill = useRef(null);
  const rk = useRef(null);
  const fl = useRef(null);
  const rl = useRef(null);
  const nodes = useRef([]);

  const ev = days[day].ev;

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (!timelineRef) return undefined;
    timelineRef.current = {
      ...(timelineRef.current || {}),
      selectDay: (idx) => {
        setDay(Math.max(0, Math.min(days.length - 1, idx)));
        setK((x) => x + 1);
      },
      setPaused: (val) => setPaused(Boolean(val)),
    };
    return () => {
      timelineRef.current = null;
    };
  }, [days.length, timelineRef]);

  useEffect(() => {
    if (!stage.current || !track.current || !base.current || !fill.current || !rk.current || !fl.current || !rl.current) {
      return undefined;
    }

    const n = ev.length;
    let sH = stage.current.clientHeight || 360;
    let sW = stage.current.clientWidth || 360;
    const onResize = () => {
      if (!stage.current) return;
      sH = stage.current.clientHeight || 360;
      sW = stage.current.clientWidth || 360;
    };
    window.addEventListener("resize", onResize);

    const trackH = Math.max(TOP + (n - 1) * GAP + BOT, sH);
    const yy = (i) => trackH - BOT - i * GAP; // event 0 at the bottom

    track.current.style.height = `${trackH}px`;
    base.current.style.top = `${yy(n - 1) - 60}px`;
    base.current.style.height = `${yy(0) - yy(n - 1) + 120}px`;
    fill.current.style.top = "0px";
    fill.current.style.height = "1px";
    fill.current.style.transformOrigin = "0 0";
    fill.current.style.willChange = "transform";
    nodes.current.forEach((d, i) => {
      if (d) d.style.top = `${yy(i)}px`;
    });

    let from = -1;
    let to = 0;
    let el = 0;
    let dur = 2800;
    let phase = "fly";
    let ry = yy(0) + 200;
    let cam = trackH - sH;
    let label = "";
    let last = performance.now();
    let raf = 0;

    const loop = (now) => {
      const dt = Math.min(now - last, 50);
      last = now;
      if (!pausedRef.current) el += dt;

      let v = 0;
      let p = 0;

      if (phase === "fly") {
        p = Math.min(el / dur, 1);
        const a = from < 0 ? yy(0) + 200 : yy(from);
        ry = a + (yy(to) - a) * ease(p);
        v = Math.sin(Math.PI * p);
        if (p >= 1) {
          phase = "hold";
          el = 0;
          spawnRing(nodes.current[to]);
        }
      } else {
        ry = yy(to);
        if (el > 1500) {
          if (to + 1 < n) {
            from = to;
            to += 1;
            phase = "fly";
            el = 0;
            dur = 2100;
          } else {
            timelineRef?.current?.onDayComplete?.(day);
            setDay((d) => (d + 1) % days.length);
            setK((x) => x + 1);
            return;
          }
        }
      }

      if (scroll?.current && !pausedRef.current) {
        scroll.current.target += v * dt * 1.2;
      }

      if (!stage.current || !track.current || !rk.current || !fl.current || !fill.current || !rl.current) {
        return;
      }

      cam += (Math.max(0, Math.min(trackH - sH, ry - sH * 0.6)) - cam) * 0.08;
      track.current.style.transform = `translate3d(0, ${(-cam).toFixed(2)}px, 0)`;
      rk.current.style.transform = `translate3d(${(sW / 2 - 18).toFixed(1)}px, ${(ry + 8).toFixed(2)}px, 0)`;
      fl.current.style.transform = `scaleY(${(v + (v > 0.05 ? Math.random() * 0.15 : 0)).toFixed(3)})`;

      const ft = ry + 8 + RH;
      const fillH = Math.max(0, yy(0) + 60 - ft);
      fill.current.style.transform = `translate3d(0, ${ft.toFixed(2)}px, 0) scaleY(${fillH.toFixed(2)})`;

      const li = phase === "fly" && from >= 0 && p < 0.5 ? from : to;
      if (ev[li][0] !== label) {
        label = ev[li][0];
        rl.current.textContent = label;
      }
      rl.current.className = `rt-rl ${to % 2 ? "l" : "r"}`;

      nodes.current.forEach((d, i) => {
        if (!d) return;
        d.classList.toggle("hit", ry <= yy(i) + 2);
        d.classList.toggle("on", phase === "hold" && i === to);
      });

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [day, k, ev, days.length, scroll]);

  return (
    <div className="rt">
      <div className="section-pixel-heading section-pixel-heading--timeline">
        <PixelHeading text="TIMELINE" />
      </div>

      <div className="rt-tabs" role="tablist" aria-label="Hackathon Days">
        {days.map((d, i) => (
          <button
            key={d.tab}
            type="button"
            role="tab"
            aria-selected={i === day}
            className={i === day ? "on" : ""}
            onClick={() => {
              setDay(i);
              setK((x) => x + 1);
            }}
          >
            {d.tab}
          </button>
        ))}
      </div>

      <div className="rt-day">{days[day].date}</div>

      <div className="rt-stage" ref={stage}>
        <div className="rt-track" ref={track}>
          <div className="rt-base" ref={base} />
          <div className="rt-fill" ref={fill} />

          {ev.map((e, i) => (
            <div
              key={`${day}-${i}`}
              ref={(el) => {
                nodes.current[i] = el;
              }}
              className={`rt-n ${i % 2 ? "R" : "L"}`}
            >
              <svg className="rt-mk" viewBox="0 0 10 10" aria-hidden="true">
                <path d="M0 0h2v2H0zM8 0h2v2H8zM4 4h2v2H4zM0 8h2v2H0zM8 8h2v2H8z" />
              </svg>
              <div className="rt-card">
                <div className="rt-m">
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <span>{e[0]}</span>
                </div>
                <b>{e[1]}</b>
              </div>
            </div>
          ))}

          <div className="rt-rk" ref={rk} aria-hidden="true">
            <svg width="36" height="44" viewBox="0 0 9 11">
              <path
                fill="#fff"
                d="M4 0h1v1H4zM3 1h3v1H3zM2 2h5v1H2zM2 3h2v1H2zM5 3h2v1H5zM2 4h5v1H2zM2 5h5v1H2zM1 6h7v1H1zM0 7h2v1H0zM3 7h3v1H3zM7 7h2v1H7zM0 8h2v1H0zM3 8h3v1H3zM7 8h2v1H7zM0 9h1v1H0zM3 9h3v1H3zM8 9h1v1H8zM3 10h1v1H3zM5 10h1v1H5z"
              />
            </svg>
            <svg className="rt-fl" ref={fl} viewBox="0 0 5 10" preserveAspectRatio="none">
              <path fill="#fff" d="M1 0h3v3H1z" />
              <path fill="#cfcfcf" d="M1 3h3v2H1z" />
              <path fill="#888" d="M2 5h1v3H2z" />
              <path fill="#444" d="M2 8h1v1H2z" />
            </svg>
            <div className="rt-rl r" ref={rl} />
          </div>
        </div>
      </div>

      <button type="button" className="rt-ctl" onClick={() => setPaused((p) => !p)}>
        {paused ? "Play" : "Pause"}
      </button>
    </div>
  );
}

export default function TimelinePage({ progress = 0, totalPages = 9, spaceScrollRef, timelineRef }) {
  // Page index 4 ("Timeline")
  let delta = progress - 4;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  if (absDelta >= 0.78) {
    return null;
  }

  const transitionStyle = getPageTransition(delta);

  return (
    <section className="timeline-page" style={transitionStyle} aria-label="Hackathon Timeline">
      <RocketTimelineInner scroll={spaceScrollRef} days={TIMELINE_DAYS} timelineRef={timelineRef} />
    </section>
  );
}
