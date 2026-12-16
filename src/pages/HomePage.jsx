import { useState } from "react";
import { EVENT_INFO, HERO_LOGOS, INSTAGRAM_URL, REGISTER_GOOGLE_FORM_URL } from "../config";
import PixelWordmark from "../components/PixelWordmark";
import CountdownTimer from "../components/CountdownTimer";
import "./HomePage.css";

export default function HomePage({ progress = 0, totalPages = 8 }) {
  const [isEnded, setIsEnded] = useState(false);

  let delta = progress;
  if (delta > totalPages / 2) delta -= totalPages;

  const absDelta = Math.abs(delta);
  if (absDelta >= 0.8) {
    return null;
  }

  const smooth01 = (t) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };
  const exitOut = delta > 0 ? smooth01(delta / 0.72) : 0;
  const enterIn = delta < 0 ? smooth01(-delta / 0.72) : 0;
  const metaK = smooth01(absDelta / 0.72);

  const wordmarkStyle =
    exitOut > 0.002
      ? {
          transform: `scale(${(1 + exitOut * 1.45).toFixed(4)})`,
          opacity: Math.max(0, 1 - exitOut * 1.15),
        }
      : enterIn > 0.002
        ? {
            transform: `scale(${(1 - enterIn * 0.36).toFixed(4)})`,
            opacity: Math.max(0, 1 - enterIn * 1.15),
          }
        : undefined;

  const metaStyle =
    absDelta > 0.002
      ? {
          transform: `scale(${(1 - metaK * 0.16).toFixed(4)})`,
          opacity: Math.max(0, 1 - metaK * 1.2),
        }
      : undefined;

  const topLogosStyle =
    absDelta > 0.002
      ? {
          transform: `translateX(-50%) scale(${(1 - metaK * 0.16).toFixed(4)})`,
          opacity: Math.max(0, 1 - metaK * 1.25),
        }
      : undefined;

  return (
    <section className="home-page" aria-label="HACK KRMU 6.0 Hero">
      <div className="home-top-logos" style={topLogosStyle}>
        {HERO_LOGOS.map((item) => (
          <img
            key={item.alt}
            src={item.src}
            alt={item.alt}
            className="home-top-logo"
            decoding="async"
          />
        ))}
      </div>

      <div className="home-hero-inner">
        <h1 className="sr-only">{EVENT_INFO.title}</h1>
        <div className="home-wordmark-wrap" style={wordmarkStyle}>
          <PixelWordmark />
        </div>

        <div className="home-lower" style={metaStyle}>
          <p className="home-meta-line">
            <span className="home-meta-dot" aria-hidden="true" />
            <span>{EVENT_INFO.datesLabel}</span>
            <span className="home-meta-dot" aria-hidden="true" />
            <span>{EVENT_INFO.venueLabel}</span>
          </p>

          <CountdownTimer onEndedChange={setIsEnded} />

          <div className="home-cta-group">
            {isEnded ? (
              <span className="pill-cta pill-cta--disabled" aria-disabled="true">
                <span className="corner-tick tl" aria-hidden="true" />
                <span className="corner-tick tr" aria-hidden="true" />
                <span className="corner-tick bl" aria-hidden="true" />
                <span className="corner-tick br" aria-hidden="true" />
                <span className="pill-cta-label">Registrations Closed</span>
              </span>
            ) : (
              <a
                href={REGISTER_GOOGLE_FORM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="pill-cta"
              >
                <span className="corner-tick tl" aria-hidden="true" />
                <span className="corner-tick tr" aria-hidden="true" />
                <span className="corner-tick bl" aria-hidden="true" />
                <span className="corner-tick br" aria-hidden="true" />
                <span className="pill-cta-label">Register Now</span>
                <span className="pill-cta-arrow" aria-hidden="true">↑</span>
              </a>
            )}

            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="pill-cta pill-cta--instagram"
              aria-label="Follow Hack KRMU on Instagram"
            >
              <svg
                className="pill-ig-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <circle cx="12" cy="12" r="4.2" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
