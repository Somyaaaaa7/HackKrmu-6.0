import { useCallback, useEffect, useRef, useState } from "react";
import {
  PS_PDF_URL,
  PS_REVEAL_DATE,
  SELECT_PS_GOOGLE_FORM_URL,
  SELECTION_CRITERIA_END_DATE,
  SELECTION_CRITERIA_PDF_URL,
  isSelectionCriteriaActive,
} from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./ThemesPage.css";

const pad = (n) => String(n).padStart(2, "0");

function getRevealTimeLeft() {
  const diff = Math.max(0, PS_REVEAL_DATE.getTime() - Date.now());
  return {
    total: diff,
    days: pad(Math.floor(diff / (1000 * 60 * 60 * 24))),
    hrs: pad(Math.floor((diff / (1000 * 60 * 60)) % 24)),
    min: pad(Math.floor((diff / (1000 * 60)) % 60)),
    sec: pad(Math.floor((diff / 1000) % 60)),
  };
}

function PsRocksOverlay({ psRef, showCriteria }) {
  const tagRef = useRef(null);
  const tagARef = useRef(null);
  const flashRef = useRef(null);
  const rockLinkRefs = useRef([]);
  const [clicks, setClicks] = useState(0);
  const [isBroken, setIsBroken] = useState(false);

  const openRockAction = useCallback((idx) => {
    const url = idx === 0 ? PS_PDF_URL : SELECT_PS_GOOGLE_FORM_URL;
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);

  const triggerReplay = useCallback(() => {
    if (!psRef?.current) return;
    psRef.current.replayNonce = (psRef.current.replayNonce || 0) + 1;
  }, [psRef]);

  useEffect(() => {
    const ctrl = psRef?.current;
    if (!ctrl) return undefined;

    ctrl.dom = {
      tag: tagRef.current,
      tagA: tagARef.current,
      labels: rockLinkRefs.current,
    };

    ctrl.onFlash = (alpha, ms) => {
      const fl = flashRef.current;
      if (!fl) return;
      fl.style.transition = "none";
      fl.style.opacity = String(alpha);
      requestAnimationFrame(() => {
        fl.style.transition = `opacity ${ms}ms ease-out`;
        fl.style.opacity = "0";
      });
    };

    ctrl.onReset = () => {
      setIsBroken(false);
      setClicks(0);
      if (tagRef.current) tagRef.current.style.opacity = "0";
      rockLinkRefs.current.forEach((el) => el && el.classList.remove("on"));
    };

    ctrl.onBreak = () => {
      setIsBroken(true);
      ctrl.onFlash?.(0.85, 850);
      [0, 1].forEach((idx, order) => {
        setTimeout(() => {
          rockLinkRefs.current[idx]?.classList.add("on");
        }, 700 + order * 240);
      });
    };

    ctrl.onSelectRock = openRockAction;
    ctrl.active = true;
    ctrl.replayNonce = (ctrl.replayNonce || 0) + 1;

    return () => {
      ctrl.active = false;
      ctrl.onFlash = null;
      ctrl.onReset = null;
      ctrl.onBreak = null;
      ctrl.onSelectRock = null;
      ctrl.dom = null;
    };
  }, [openRockAction, psRef]);

  const handleStageClick = (e) => {
    if (e.target.closest(".ps3d-replay, .ps3d-rock-link")) return;
    if (psRef?.current && !isBroken) {
      const next = Math.min(6, (psRef.current.clicks || 0) + 1);
      psRef.current.clicks = next;
      setClicks(next);
    }
  };

  return (
    <div className={`ps3d-stage ${!isBroken ? "is-clickable" : ""}`} onPointerUp={handleStageClick}>
      <div ref={flashRef} className="ps3d-flash" aria-hidden="true" />

      {/* Label projected over the single big PS reveal asteroid */}
      <div ref={tagRef} className="ps3d-big-tag" aria-live="polite">
        <div ref={tagARef} className="ps3d-big-main">
          REVEAL
          <br />
          PROBLEM STATEMENT
        </div>
      </div>

      {/* 2 Medium Clickable Rocks after 6-click break */}
      <a
        ref={(el) => {
          rockLinkRefs.current[0] = el;
        }}
        href={PS_PDF_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="ps3d-rock-link"
        onMouseEnter={() => psRef?.current && (psRef.current.hoveredIdx = 0)}
        onMouseLeave={() => psRef?.current && (psRef.current.hoveredIdx = -1)}
      >
        <span className="ps3d-rock-sub">PROBLEM STATEMENTS</span>
        <b>VIEW PS &#8599;</b>
      </a>

      <a
        ref={(el) => {
          rockLinkRefs.current[1] = el;
        }}
        href={SELECT_PS_GOOGLE_FORM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="ps3d-rock-link"
        onMouseEnter={() => psRef?.current && (psRef.current.hoveredIdx = 1)}
        onMouseLeave={() => psRef?.current && (psRef.current.hoveredIdx = -1)}
      >
        <span className="ps3d-rock-sub">TEAM SUBMISSION</span>
        <b>SELECT PS &#8599;</b>
      </a>

      {!isBroken ? (
        <p className="ps3d-hint">
          {clicks === 0
            ? "(Click the rock 6 times to reveal problem statement)"
            : `(Crack the rock open • ${clicks} / 6)`}
        </p>
      ) : (
        <div className="ps3d-bottom-actions">
          {showCriteria && (
            <a
              href={SELECTION_CRITERIA_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="ps3d-criteria-btn"
            >
              SELECTION CRITERIA PDF &#8599;
            </a>
          )}
          <button type="button" className="ps3d-replay" onClick={triggerReplay}>
            Replay
          </button>
        </div>
      )}
    </div>
  );
}

export default function ThemesPage({ progress = 0, totalPages = 10, psRef, themeRef }) {
  const [timeLeft, setTimeLeft] = useState(getRevealTimeLeft);
  const [criteriaActive, setCriteriaActive] = useState(() => isSelectionCriteriaActive());

  useEffect(() => {
    const syncTimers = () => {
      setTimeLeft(getRevealTimeLeft());
      setCriteriaActive(isSelectionCriteriaActive());
    };
    const needRevealTick = Date.now() < PS_REVEAL_DATE.getTime();
    const needCriteriaTick = Date.now() < SELECTION_CRITERIA_END_DATE.getTime();
    if (!needRevealTick && !needCriteriaTick) return undefined;
    const id = setInterval(syncTimers, 1000);
    return () => clearInterval(id);
  }, []);

  // Page index 3 ("Themes")
  let delta = progress - 3;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  const isVisible = absDelta < 0.78;
  const isLanded = absDelta < 0.35;
  const isRevealed = timeLeft.total <= 0;
  const showCriteria = criteriaActive && !isRevealed;
  const [criteriaToastOpen, setCriteriaToastOpen] = useState(false);
  const toastShownForVisitRef = useRef(false);

  const closeCriteriaNotice = useCallback(() => {
    setCriteriaToastOpen(false);
    if (themeRef?.current) {
      themeRef.current.noticeOpen = false;
    }
  }, [themeRef]);

  useEffect(() => {
    if (!showCriteria) {
      toastShownForVisitRef.current = false;
      setCriteriaToastOpen(false);
      if (themeRef?.current) {
        themeRef.current.noticeOpen = false;
      }
      return;
    }
    if (isLanded) {
      if (!toastShownForVisitRef.current) {
        toastShownForVisitRef.current = true;
        setCriteriaToastOpen(true);
        if (themeRef?.current) {
          themeRef.current.noticeOpen = true;
        }
      }
    } else {
      toastShownForVisitRef.current = false;
      setCriteriaToastOpen(false);
      if (themeRef?.current) {
        themeRef.current.noticeOpen = false;
      }
    }
  }, [isLanded, showCriteria, themeRef]);

  useEffect(() => {
    const ctrl = themeRef?.current;
    if (!ctrl) return;
    ctrl.active = isVisible;
    ctrl.delta = delta;
    ctrl.isRevealed = isRevealed;
    ctrl.noticeOpen = showCriteria && criteriaToastOpen;
    ctrl.closeNotice = closeCriteriaNotice;
  }, [themeRef, isVisible, delta, isRevealed, showCriteria, criteriaToastOpen, closeCriteriaNotice]);

  if (!isVisible) {
    return null;
  }

  let transitionStyle = getPageTransition(delta);
  if (transitionStyle) {
    transitionStyle = { transform: transitionStyle.transform, opacity: transitionStyle.opacity };
  }
  const isEndingSoon = !isRevealed && timeLeft.total <= 30 * 60 * 1000;

  return (
    <section
      className={`themes-page ${isRevealed ? "is-revealed-stage" : ""}`}
      style={transitionStyle}
      aria-label="Hackathon Themes"
    >
      <div className="themes-container">
        <div className="themes-header">
          <div className="section-pixel-heading">
            <PixelHeading text="THEMES" />
          </div>
        </div>

        {!isRevealed ? (
          <div className={`ps-panel ${isEndingSoon ? "is-soon" : ""}`}>
            <span className="corner-tick tl" aria-hidden="true" />
            <span className="corner-tick tr" aria-hidden="true" />
            <span className="corner-tick bl" aria-hidden="true" />
            <span className="corner-tick br" aria-hidden="true" />

            <p className="ps-status-text">{"{ Problem Statements Reveal In }"}</p>

            <div className="ps-clock" role="timer">
              <span>{timeLeft.days}</span>
              <span className="ps-colon">:</span>
              <span>{timeLeft.hrs}</span>
              <span className="ps-colon">:</span>
              <span>{timeLeft.min}</span>
              <span className="ps-colon">:</span>
              <span>{timeLeft.sec}</span>
            </div>

            {showCriteria && (
              <a
                href={SELECTION_CRITERIA_PDF_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="ps-criteria-btn"
              >
                SELECTION CRITERIA PDF &#8599;
              </a>
            )}
          </div>
        ) : (
          <PsRocksOverlay psRef={psRef} showCriteria={showCriteria} />
        )}
      </div>

      {showCriteria && criteriaToastOpen && (
        <div className="themes-toast" role="dialog" aria-label="Selection criteria notice">
          <span className="corner-tick tl" aria-hidden="true" />
          <span className="corner-tick tr" aria-hidden="true" />
          <span className="corner-tick bl" aria-hidden="true" />
          <span className="corner-tick br" aria-hidden="true" />

          <button
            type="button"
            className="themes-toast-close"
            onClick={closeCriteriaNotice}
            aria-label="Close selection criteria notice"
          >
            &times;
          </button>

          <p className="themes-toast-kicker">{"{ NOTICE }"}</p>
          <p className="themes-toast-msg">Make sure to read the Selection Criteria</p>
          <a
            href={SELECTION_CRITERIA_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="themes-toast-link"
          >
            OPEN PDF &#8599;
          </a>
        </div>
      )}
    </section>
  );
}
