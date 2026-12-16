import { useEffect } from "react";
import { REGISTER_GOOGLE_FORM_URL, REGISTRATION_CLOSE_DATE } from "../config";
import "./RegistrationClosingPopup.css";

function formatClosingDate(date) {
  try {
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return "15 Feb 2027";
  }
}

export default function RegistrationClosingPopup({ onClose }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const closeDateLabel = formatClosingDate(REGISTRATION_CLOSE_DATE);

  return (
    <div className="reg-close-backdrop" role="presentation">
      <div
        className="reg-close-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reg-close-title"
      >
        <span className="corner-tick tl" aria-hidden="true" />
        <span className="corner-tick tr" aria-hidden="true" />
        <span className="corner-tick bl" aria-hidden="true" />
        <span className="corner-tick br" aria-hidden="true" />

        <button
          type="button"
          className="reg-close-x"
          onClick={onClose}
          aria-label="Close registration reminder"
        >
          &times;
        </button>

        <p className="reg-close-kicker">{"{ REMINDER }"}</p>
        <h2 id="reg-close-title" className="reg-close-title">
          REGISTRATIONS CLOSING SOON
        </h2>
        <p className="reg-close-desc">
          Registrations close on <strong>{closeDateLabel}</strong>. Lock in your
          team&apos;s spot before the deadline!
        </p>

        <a
          href={REGISTER_GOOGLE_FORM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="reg-close-cta"
        >
          REGISTER NOW &#8599;
        </a>
      </div>
    </div>
  );
}
