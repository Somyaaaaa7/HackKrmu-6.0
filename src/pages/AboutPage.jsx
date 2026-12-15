import { ABOUT_INFO } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./AboutPage.css";

export default function AboutPage({ progress = 0, totalPages = 10 }) {
  // Page index 1 ("About")
  let delta = progress - 1;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  if (absDelta >= 0.78) {
    return null;
  }

  const transitionStyle = getPageTransition(delta);

  return (
    <section className="about-page" style={transitionStyle} aria-label="About Hack KRMU 6.0">
      <div className="about-container">
        <div className="about-header">
          <div className="section-pixel-heading">
            <PixelHeading text="ABOUT US" />
          </div>
        </div>

        <div className="about-grid">
          <div className="about-copy">
            {ABOUT_INFO.paragraphs.map((text, idx) => (
              <p key={idx}>{text}</p>
            ))}

            <div className="about-stats">
              {ABOUT_INFO.stats.map((s) => (
                <div className="about-stat-box" key={s.label}>
                  <span className="about-stat-val">{s.value}</span>
                  <span className="about-stat-lbl">{s.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="about-photo-frame">
            <span className="corner-tick tl" aria-hidden="true" />
            <span className="corner-tick tr" aria-hidden="true" />
            <span className="corner-tick bl" aria-hidden="true" />
            <span className="corner-tick br" aria-hidden="true" />

            <div className="about-photo-inner">
              <img src={ABOUT_INFO.photo} alt={ABOUT_INFO.photoAlt} loading="lazy" decoding="async" />
            </div>

            <div className="about-photo-caption">
              <span>{ABOUT_INFO.photoCaptionLeft}</span>
              <span>{ABOUT_INFO.photoCaptionRight}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
