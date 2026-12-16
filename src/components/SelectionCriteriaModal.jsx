import { useEffect } from "react";
import { SELECTION_CRITERIA_PDF_URL } from "../config";
import "./SelectionCriteriaModal.css";

export default function SelectionCriteriaModal({ onClose }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="criteria-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="criteria-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="criteria-modal-card">
        <span className="corner-tick tl" aria-hidden="true" />
        <span className="corner-tick tr" aria-hidden="true" />
        <span className="corner-tick bl" aria-hidden="true" />
        <span className="corner-tick br" aria-hidden="true" />

        <div className="criteria-modal-scroll">
          <div className="criteria-modal-kicker">{"{ IMPORTANT BRIEFING }"}</div>
          <h2 id="criteria-modal-title" className="criteria-modal-title">
            WAIT! READ SELECTION CRITERIA
          </h2>

          <p className="criteria-modal-desc">
            Before moving ahead, check out the official{" "}
            <strong>HACK KRMU 6.0 Selection Criteria</strong> — covering{" "}
            <span>Round 1 (Free Online PPT Submission)</span>,{" "}
            <span>Round 2 Offline Shortlisting (₹799/team)</span>, and{" "}
            <span>PS &amp; Open Innovation Tracks</span>.
          </p>

          <div className="criteria-modal-actions">
            <a
              href={SELECTION_CRITERIA_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="criteria-modal-btn primary"
            >
              VIEW SELECTION CRITERIA PDF ↗
            </a>
            <button
              type="button"
              className="criteria-modal-btn secondary"
              onClick={onClose}
            >
              CONTINUE EXPLORING →
            </button>
          </div>

          <p className="criteria-modal-hint">(OPENS OFFICIAL PDF IN NEW TAB)</p>
        </div>
      </div>
    </div>
  );
}
