import { SPONSORS_CTA_URL, SPONSORS_LIST, resolveSponsorLogo } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./SponsorsPage.css";

const pad = (n) => String(n).padStart(2, "0");

export default function SponsorsPage({ progress = 0, totalPages = 9 }) {
  // Page index 2 ("Sponsors")
  let delta = progress - 2;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  if (absDelta >= 0.78) {
    return null;
  }

  const transitionStyle = getPageTransition(delta);

  return (
    <section className="sponsors-page" style={transitionStyle} aria-label="Hackathon Sponsors">
      <div className="sponsors-container">
        <div className="sponsors-header">
          <div className="section-pixel-heading">
            <PixelHeading text="SPONSORS" />
          </div>
        </div>

        <div className="sponsors-grid">
          {SPONSORS_LIST.map((sp, idx) => {
            const logoUrl = resolveSponsorLogo(sp.logo);
            const inner = (
              <>
                <span className="corner-tick tl" aria-hidden="true" />
                <span className="corner-tick tr" aria-hidden="true" />
                <span className="corner-tick bl" aria-hidden="true" />
                <span className="corner-tick br" aria-hidden="true" />

                <div className="sponsor-meta">
                  <span className="sponsor-tier">{sp.tier}</span>
                  <span className="sponsor-num">{pad(idx + 1)}</span>
                </div>

                <div className="sponsor-body">
                  {logoUrl ? (
                    <img className="sponsor-logo" src={logoUrl} alt={sp.name} loading="lazy" decoding="async" />
                  ) : (
                    <h3 className="sponsor-name">{sp.name}</h3>
                  )}
                  <span className="sponsor-tag">{sp.tag}</span>
                </div>
              </>
            );

            return sp.url ? (
              <a
                key={`${sp.tier}-${sp.name}-${idx}`}
                className="sponsor-box is-link"
                href={sp.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {inner}
              </a>
            ) : (
              <article key={`${sp.tier}-${sp.name}-${idx}`} className="sponsor-box">
                {inner}
              </article>
            );
          })}
        </div>

        <div className="sponsors-footer">
          <a
            href={SPONSORS_CTA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="sponsor-cta-btn"
          >
            <span className="corner-tick tl" aria-hidden="true" />
            <span className="corner-tick tr" aria-hidden="true" />
            <span className="corner-tick bl" aria-hidden="true" />
            <span className="corner-tick br" aria-hidden="true" />
            <span>Become a Sponsor</span>
            <span aria-hidden="true">&#8599;</span>
          </a>
        </div>
      </div>
    </section>
  );
}
