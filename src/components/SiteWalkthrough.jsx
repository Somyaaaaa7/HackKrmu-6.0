import { useCallback, useEffect, useRef, useState } from "react";
import { PAGES } from "../config";
import "./SiteWalkthrough.css";

export default function SiteWalkthrough({
  enabled,
  activeIndex,
  jumpToPage,
  manualInterruptRef,
  timelineRef,
  galleryRef,
  prizeRef,
  teamRef,
  faqRef,
  onRailNavigateRef,
  externalPause = false,
  onWalkthroughStart,
  onThemesExit,
}) {
  const [promptVisible, setPromptVisible] = useState(false);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [confirmStopOpen, setConfirmStopOpen] = useState(false);
  const [phaseMode, setPhaseMode] = useState("auto"); // "auto" | "gallery-wait" | "prizes-wait" | "done"
  const [stepLabel, setStepLabel] = useState("");
  const [stepIdx, setStepIdx] = useState(0);

  const runIdRef = useRef(0);
  const pausedRef = useRef(false);
  const externalPauseRef = useRef(externalPause);
  const activeIndexRef = useRef(activeIndex);
  const stepIdxRef = useRef(0);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);
  const signalRef = useRef(0);
  const nextOverrideRef = useRef(null);
  const continueSignalRef = useRef(0);
  const wasPausedBeforeConfirmRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
    externalPauseRef.current = externalPause;
    timelineRef?.current?.setPaused?.(running && (paused || externalPause));
  }, [paused, externalPause, running, timelineRef]);

  const stopWalkthrough = useCallback(() => {
    runIdRef.current += 1;
    pausedRef.current = false;
    nextOverrideRef.current = null;
    setConfirmStopOpen(false);
    setPaused(false);
    setPhaseMode("auto");
    setRunning(false);
    setStepLabel("");
    timelineRef?.current?.setPaused?.(false);
  }, [timelineRef]);

  // Show centered modal prompt once opening countdown finishes
  useEffect(() => {
    if (!enabled) return undefined;
    const id = setTimeout(() => setPromptVisible(true), 120);
    return () => clearTimeout(id);
  }, [enabled]);

  // Clicking a RocketRail waypoint while running jumps Walkthrough directly to that step (never stops/hides UI).
  // Manual wheel/touch pauses briefly only while user scrolls manually without hiding the control bar.
  useEffect(() => {
    if (manualInterruptRef) {
      manualInterruptRef.current = () => {
        if (running && !pausedRef.current && phaseMode === "auto") {
          pausedRef.current = true;
          setPaused(true);
        }
      };
    }
    if (onRailNavigateRef) {
      onRailNavigateRef.current = (idx) => {
        if (!running) return false;
        const target = Math.max(0, Math.min(PAGES.length - 1, Number(idx) || 0));
        pausedRef.current = false;
        setPaused(false);
        continueSignalRef.current += 1;
        nextOverrideRef.current = target;
        signalRef.current += 1;
        return true;
      };
    }
  }, [manualInterruptRef, onRailNavigateRef, phaseMode, running]);

  useEffect(() => () => {
    runIdRef.current += 1;
  }, []);

  const handleContinueOrSkip = useCallback(() => {
    if (!running) return;
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
    }
    continueSignalRef.current += 1;
    nextOverrideRef.current = Math.min(PAGES.length, stepIdxRef.current + 1);
    signalRef.current += 1;
  }, [running]);

  const handlePrevPage = useCallback(() => {
    if (!running) return;
    const targetPrev = Math.max(0, stepIdxRef.current - 1);
    // Going back automatically pauses the walkthrough so the user can read at their own pace
    pausedRef.current = true;
    setPaused(true);
    nextOverrideRef.current = targetPrev;
    signalRef.current += 1;
  }, [running]);

  const handleTogglePauseResume = useCallback(() => {
    if (!running) return;
    if (phaseMode === "gallery-wait") {
      handleContinueOrSkip();
      return;
    }
    setPaused((p) => {
      const next = !p;
      pausedRef.current = next;
      return next;
    });
  }, [handleContinueOrSkip, phaseMode, running]);

  const handleAskStop = useCallback(() => {
    if (!running) return;
    wasPausedBeforeConfirmRef.current = pausedRef.current;
    pausedRef.current = true;
    setPaused(true);
    setConfirmStopOpen(true);
  }, [running]);

  const handleCancelStop = useCallback(() => {
    setConfirmStopOpen(false);
    const keepPaused = wasPausedBeforeConfirmRef.current || phaseMode === "gallery-wait";
    pausedRef.current = keepPaused;
    setPaused(keepPaused);
  }, [phaseMode]);

  const startWalkthrough = useCallback(async () => {
    onWalkthroughStart?.();
    setPromptVisible(false);
    setConfirmStopOpen(false);
    const myRunId = ++runIdRef.current;
    pausedRef.current = false;
    nextOverrideRef.current = null;
    setPaused(false);
    setPhaseMode("auto");
    setRunning(true);

    // Pause-aware & jump-signal-aware timer
    const waitStep = (ms, token, allowPause = true) =>
      new Promise((resolve) => {
        let elapsed = 0;
        let last = performance.now();
        const id = setInterval(() => {
          const now = performance.now();
          const dt = now - last;
          last = now;

          if (runIdRef.current !== myRunId) {
            clearInterval(id);
            resolve("abort");
            return;
          }
          if (signalRef.current !== token) {
            clearInterval(id);
            resolve("jump");
            return;
          }
          if (!externalPauseRef.current && (!allowPause || !pausedRef.current)) {
            elapsed += dt;
            if (elapsed >= ms) {
              clearInterval(id);
              resolve("ok");
            }
          }
        }, 50);
      });

    // Wait until a predicate becomes true (or aborted/jumped)
    const waitUntil = (pred, token) =>
      new Promise((resolve) => {
        const id = setInterval(() => {
          if (runIdRef.current !== myRunId) {
            clearInterval(id);
            resolve("abort");
            return;
          }
          if (signalRef.current !== token) {
            clearInterval(id);
            resolve("jump");
            return;
          }
          if (pred()) {
            clearInterval(id);
            resolve("ok");
          }
        }, 60);
      });

    const glideTo = async (idx, durationMs, token) => {
      if (runIdRef.current !== myRunId) return "abort";
      // Clear any sub-frame/rock before leaving Gallery or FAQ
      galleryRef?.current?.onSelect?.(-1);
      faqRef?.current?.onSelect?.(-1);
      stepIdxRef.current = idx;
      setStepIdx(idx);
      setStepLabel(PAGES[idx]?.label || "");
      setPhaseMode("auto");
      jumpToPage(idx, durationMs);
      const settle = await waitStep(durationMs + 260, token, false);
      if (settle !== "ok") return settle;
      if (externalPauseRef.current) {
        return waitUntil(() => !externalPauseRef.current, token);
      }
      return "ok";
    };

    const steps = [
      // 0: Home
      async (token) => {
        stepIdxRef.current = 0;
        setStepIdx(0);
        setStepLabel(PAGES[0].label);
        if (activeIndexRef.current !== 0) {
          if ((await glideTo(0, 1400, token)) !== "ok") return;
        }
        await waitStep(3000, token);
      },
      // 1: About
      async (token) => {
        if ((await glideTo(1, 1650, token)) !== "ok") return;
        await waitStep(4500, token);
      },
      // 2: Sponsors
      async (token) => {
        if ((await glideTo(2, 1650, token)) !== "ok") return;
        await waitStep(4000, token);
      },
      // 3: Themes
      async (token) => {
        if ((await glideTo(3, 1650, token)) !== "ok") return;
        await waitStep(4200, token);
      },
      // 4: Timeline (Full Day 1 -> Full Day 2 -> Full Day 3 event-by-event!)
      async (token) => {
        if ((await glideTo(4, 1650, token)) !== "ok") return;
        if (onThemesExit?.()) {
          if ((await waitStep(90, token, false)) !== "ok") return;
        }
        if (externalPauseRef.current) {
          if ((await waitUntil(() => !externalPauseRef.current, token)) !== "ok") return;
        }
        let finishedDays = 0;
        let lastCompletedDay = -1;
        if (timelineRef?.current) {
          timelineRef.current.selectDay?.(0);
          timelineRef.current.onDayComplete = (d) => {
            if (d === lastCompletedDay) return;
            lastCompletedDay = d;
            finishedDays += 1;
          };
        }
        await waitUntil(() => finishedDays >= 3, token);
        if (timelineRef?.current) timelineRef.current.onDayComplete = null;
      },
      // 5: Gallery (Auto-pause so viewer explores freely; resumes when Next/Resume is clicked)
      async (token) => {
        if ((await glideTo(5, 1650, token)) !== "ok") return;
        if ((await waitStep(750, token, false)) !== "ok") return;

        setPhaseMode("gallery-wait");
        setPaused(true);
        pausedRef.current = true;
        const waitCont = continueSignalRef.current;

        await waitUntil(() => continueSignalRef.current !== waitCont, token);

        setPhaseMode("auto");
        setPaused(false);
        pausedRef.current = false;
        galleryRef?.current?.onSelect?.(-1);
        if (runIdRef.current === myRunId && signalRef.current === token) {
          await waitStep(400, token, false);
        }
      },
      // 6: Prizes (Wait for 5,00,000+ arrival, pause for user's 6 clicks, admire prizes, then continue)
      async (token) => {
        if ((await glideTo(6, 1650, token)) !== "ok") return;
        if ((await waitStep(2500, token)) !== "ok") return;

        if (!prizeRef?.current?.broken) {
          setPhaseMode("prizes-wait");
          const breakRes = await waitUntil(() => Boolean(prizeRef?.current?.broken), token);
          setPhaseMode("auto");
          if (breakRes !== "ok") return;
        }
        // Hold so viewer sees 3rd -> 2nd -> 1st prize rocks & 5 Track Prizes clearly
        await waitStep(5600, token);
      },
      // 7: Our Team (Slow showcase through CONVENORS -> Co-Convenor -> Organising Team 2x2)
      async (token) => {
        if ((await glideTo(7, 1650, token)) !== "ok") return;
        if ((await waitStep(1750, token)) !== "ok") return;
        const total = teamRef?.current?.count || 0;
        for (let s = 1; s < total; s++) {
          if (runIdRef.current !== myRunId || signalRef.current !== token) return;
          teamRef?.current?.stepTo?.(s);
          if ((await waitStep(2500, token)) !== "ok") return;
        }
        await waitStep(1400, token);
      },
      // 8: FAQ'S (Show the floating FAQ asteroid field clearly before final landing at Venue)
      async (token) => {
        if ((await glideTo(8, 1650, token)) !== "ok") return;
        await waitStep(4400, token);
      },
      // 9: Venue (Glide smoothly to final stop: VENUE? fly-through -> rocket -> Earth zoom -> KRMU photo)
      async (token) => {
        if ((await glideTo(9, 1650, token)) !== "ok") return;
        setPhaseMode("done");
        await waitStep(12000, token, true);
      },
    ];

    let idx = 0;
    while (idx < steps.length && runIdRef.current === myRunId) {
      const token = signalRef.current;
      stepIdxRef.current = idx;
      setStepIdx(idx);
      setStepLabel(PAGES[idx]?.label || "");

      await steps[idx](token);
      if (runIdRef.current !== myRunId) return;

      if (nextOverrideRef.current !== null) {
        idx = nextOverrideRef.current;
        nextOverrideRef.current = null;
      } else {
        idx += 1;
      }
    }

    if (runIdRef.current === myRunId) {
      stopWalkthrough();
    }
  }, [faqRef, galleryRef, jumpToPage, onThemesExit, onWalkthroughStart, prizeRef, stopWalkthrough, teamRef, timelineRef]);

  if (!enabled) return null;

  const statusText =
    externalPause
      ? "WAIT // SELECTION CRITERIA"
      : phaseMode === "gallery-wait"
      ? "GALLERY"
      : phaseMode === "prizes-wait"
        ? "PRIZES"
        : phaseMode === "done"
          ? "VENUE"
          : `${paused ? "PAUSED" : "WALKTHROUGH"} // ${stepLabel.toUpperCase()} (${stepIdx + 1}/${PAGES.length})`;

  return (
    <>
      {promptVisible && !running && (
        <div className="wt-backdrop" role="presentation">
          <div className="wt-prompt" role="dialog" aria-modal="true" aria-label="Site walkthrough prompt">
            <span className="corner-tick tl" aria-hidden="true" />
            <span className="corner-tick tr" aria-hidden="true" />
            <span className="corner-tick bl" aria-hidden="true" />
            <span className="corner-tick br" aria-hidden="true" />

            <h2 className="wt-title">WANT A SITE WALKTHROUGH?</h2>
            <p className="wt-desc">
              Sit back, relax, and enjoy a guided cosmic walkthrough of Hack KRMU 6.0.
            </p>
            <div className="wt-actions">
              <button type="button" className="wt-btn is-primary" onClick={startWalkthrough}>
                Yes, Start Walkthrough
              </button>
              <button
                type="button"
                className="wt-btn"
                onClick={() => setPromptVisible(false)}
              >
                No, Explore Manually
              </button>
            </div>
          </div>
        </div>
      )}

      {!promptVisible && !running && activeIndex === 0 && (
        <button
          type="button"
          className="wt-reopen"
          onClick={startWalkthrough}
          title="Start automatic site walkthrough"
        >
          Site Walkthrough &#8599;
        </button>
      )}

      {running && (
        <>
          <div
            className={`wt-bar wt-bar--left ${paused || phaseMode === "gallery-wait" || phaseMode === "prizes-wait" ? "is-interactive" : ""}`}
            role="region"
            aria-label="Walkthrough playback controls"
          >
            <span
              className={`wt-dot ${paused || phaseMode === "gallery-wait" || phaseMode === "prizes-wait" ? "is-paused" : ""}`}
              aria-hidden="true"
            />
            <span className="wt-status">{statusText}</span>

            <div className="wt-bar-btns">
              <button
                type="button"
                className="wt-ctl"
                onClick={handlePrevPage}
                disabled={stepIdx <= 0}
                title="Go back to previous page and pause to read"
              >
                &larr; Prev
              </button>

              {phaseMode === "gallery-wait" ? (
                <button type="button" className="wt-next-btn" onClick={handleContinueOrSkip}>
                  Next &rarr;
                </button>
              ) : (
                (phaseMode === "auto" || paused) && (
                  <button
                    type="button"
                    className={paused ? "wt-next-btn" : "wt-ctl"}
                    onClick={handleTogglePauseResume}
                  >
                    {paused ? "Resume" : "Pause"}
                  </button>
                )
              )}
            </div>
          </div>

          <div
            className={`wt-bar wt-bar--right ${paused || phaseMode === "gallery-wait" || phaseMode === "prizes-wait" ? "is-interactive" : ""}`}
            role="region"
            aria-label="Walkthrough navigation controls"
          >
            <div className="wt-bar-btns">
              {phaseMode !== "gallery-wait" && phaseMode !== "done" && (
                <button
                  type="button"
                  className="wt-ctl"
                  onClick={handleContinueOrSkip}
                  title="Skip to next section"
                >
                  Skip &rarr;
                </button>
              )}

              <button type="button" className="wt-stop" onClick={handleAskStop}>
                Stop
              </button>
            </div>
          </div>
        </>
      )}

      {running && confirmStopOpen && (
        <div className="wt-backdrop" role="presentation">
          <div className="wt-confirm" role="alertdialog" aria-modal="true" aria-label="Confirm stop walkthrough">
            <span className="corner-tick tl" aria-hidden="true" />
            <span className="corner-tick tr" aria-hidden="true" />
            <span className="corner-tick bl" aria-hidden="true" />
            <span className="corner-tick br" aria-hidden="true" />

            <h3 className="wt-confirm-title">STOP WALKTHROUGH?</h3>
            <p className="wt-confirm-desc">
              Are you sure you want to stop the walkthrough?
            </p>
            <div className="wt-confirm-actions">
              <button type="button" className="wt-btn is-primary" onClick={stopWalkthrough}>
                Yes, Stop
              </button>
              <button type="button" className="wt-btn" onClick={handleCancelStop}>
                No, Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
