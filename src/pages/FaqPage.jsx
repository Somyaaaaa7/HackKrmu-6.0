import { useEffect, useState } from "react";
import { FAQS_LIST } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./FaqPage.css";

const pad = (n) => String(n).padStart(2, "0");

export default function FaqPage({ progress = 0, totalPages = 9, faqRef }) {
  const [selected, setSelected] = useState(-1);

  // Page index 8 ("FAQ'S")
  let delta = progress - 8;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  const isVisible = absDelta < 0.78;
  const isFocused = absDelta < 0.45;

  useEffect(() => {
    const ctrl = faqRef?.current;
    if (!ctrl) return;
    ctrl.active = isVisible;
    ctrl.delta = delta;
    ctrl.selected = selected;
    ctrl.onSelect = (idx) => setSelected((prev) => (prev === idx ? -1 : idx));

    if (!isVisible && selected !== -1) {
      setSelected(-1);
    }
  }, [faqRef, isVisible, delta, selected]);

  useEffect(() => {
    if (!isFocused) return undefined;

    const onKeyDown = (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setSelected((s) => (s < 0 ? 0 : (s + 1) % FAQS_LIST.length));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSelected((s) =>
          s < 0 ? FAQS_LIST.length - 1 : (s - 1 + FAQS_LIST.length) % FAQS_LIST.length
        );
      } else if (e.key === "Escape") {
        setSelected(-1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFocused]);

  if (!isVisible) {
    return null;
  }

  let transitionStyle = getPageTransition(delta, 0.78, 0.24, 0.32);
  if (transitionStyle) {
    transitionStyle = { transform: transitionStyle.transform, opacity: transitionStyle.opacity };
  }

  const activeFaq = selected >= 0 && selected < FAQS_LIST.length ? FAQS_LIST[selected] : null;

  return (
    <section className="faq-page" style={transitionStyle} aria-label="Frequently Asked Questions">
      <div className="faq-header">
        <div className="section-pixel-heading">
          <PixelHeading text="FAQ'S" />
        </div>
        <p className="faq-hint">
          {selected < 0
            ? "(CLICK A ROCK TO READ THE ANSWER)"
            : "(ARROW KEYS TO HOP BETWEEN ROCKS • ESC FOR OVERVIEW)"}
        </p>
      </div>

      <div className={`faq-panel ${activeFaq ? "show" : ""}`} aria-live="polite">
        <span className="corner-tick tl" aria-hidden="true" />
        <span className="corner-tick tr" aria-hidden="true" />
        <span className="corner-tick bl" aria-hidden="true" />
        <span className="corner-tick br" aria-hidden="true" />

        {activeFaq && (
          <>
            <div className="faq-panel-top">
              <span className="faq-k">
                QUESTION {pad(selected + 1)} / {pad(FAQS_LIST.length)}
              </span>
              <div className="faq-panel-arrows">
                <button
                  type="button"
                  aria-label="Previous FAQ"
                  onClick={() =>
                    setSelected((selected - 1 + FAQS_LIST.length) % FAQS_LIST.length)
                  }
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="Next FAQ"
                  onClick={() => setSelected((selected + 1) % FAQS_LIST.length)}
                >
                  →
                </button>
                <button
                  type="button"
                  aria-label="Back to all rocks"
                  onClick={() => setSelected(-1)}
                >
                  ×
                </button>
              </div>
            </div>
            <h2 className="faq-q">{activeFaq.q}</h2>
            <p className="faq-a">{activeFaq.a}</p>
          </>
        )}
      </div>

      <nav className="faq-nav" aria-label="FAQ Questions">
        {FAQS_LIST.map((item, i) => (
          <button
            key={item.q}
            type="button"
            className={i === selected ? "on" : ""}
            title={item.q}
            aria-label={item.q}
            onClick={() => setSelected(i)}
          >
            {pad(i + 1)}
          </button>
        ))}
        <button
          type="button"
          className={selected < 0 ? "on" : ""}
          onClick={() => setSelected(-1)}
        >
          ALL
        </button>
      </nav>
    </section>
  );
}
