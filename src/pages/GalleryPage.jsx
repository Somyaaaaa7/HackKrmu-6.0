import { useEffect, useState } from "react";
import { GALLERY_IMAGES } from "../config";
import { PixelHeading } from "../components/PixelWordmark";
import { getPageTransition } from "../hooks/useSpaceScroll";
import "./GalleryPage.css";

const pad = (n) => String(n).padStart(2, "0");

export default function GalleryPage({ progress = 0, totalPages = 10, galleryRef }) {
  const [selected, setSelected] = useState(-1);

  // Page index 5 ("Gallery")
  let delta = progress - 5;
  if (delta > totalPages / 2) delta -= totalPages;
  if (delta < -totalPages / 2) delta += totalPages;

  const absDelta = Math.abs(delta);
  const isVisible = absDelta < 0.78;
  const isFocused = absDelta < 0.45;
  const totalFrames = GALLERY_IMAGES.length;

  useEffect(() => {
    const ctrl = galleryRef?.current;
    if (!ctrl) return;
    ctrl.active = isVisible;
    ctrl.delta = delta;
    ctrl.selected = selected;
    ctrl.onSelect = (idx) => setSelected(idx);

    if (!isVisible && selected !== -1) {
      setSelected(-1);
    }
  }, [galleryRef, isVisible, delta, selected]);

  useEffect(() => {
    if (!isFocused) return undefined;

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setSelected(-1);
      } else if (selected >= 0 && e.key === "ArrowRight") {
        e.preventDefault();
        setSelected((s) => (s + 1) % totalFrames);
      } else if (selected >= 0 && e.key === "ArrowLeft") {
        e.preventDefault();
        setSelected((s) => (s - 1 + totalFrames) % totalFrames);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFocused, selected, totalFrames]);

  if (!isVisible) {
    return null;
  }

  let transitionStyle = getPageTransition(delta, 0.78, 0.24, 0.32);
  if (transitionStyle) {
    transitionStyle = { transform: transitionStyle.transform, opacity: transitionStyle.opacity };
  }

  const activeItem =
    selected >= 0 && selected < totalFrames
      ? typeof GALLERY_IMAGES[selected] === "string"
        ? { title: `Frame ${pad(selected + 1)}`, caption: "HACK KRMU Edition Memory" }
        : GALLERY_IMAGES[selected]
      : null;

  return (
    <section className="gallery-page" style={transitionStyle} aria-label="Hackathon Photo Gallery">
      <header className={`gl-head ${activeItem ? "hide" : ""}`}>
        <div className="section-pixel-heading">
          <PixelHeading text="GALLERY" />
        </div>
      </header>

      <p className={`gl-hint ${activeItem ? "hide" : ""}`}>
        (CLICK A FRAME FOR ORIGINAL COLOR &amp; ZOOM.)
      </p>

      <aside className={`gl-panel ${activeItem ? "on" : ""}`} aria-label="Gallery navigation">
        <span className="corner-tick tl" aria-hidden="true" />
        <span className="corner-tick tr" aria-hidden="true" />
        <span className="corner-tick bl" aria-hidden="true" />
        <span className="corner-tick br" aria-hidden="true" />

        {activeItem && (
          <div className="gl-row">
            <button
              type="button"
              aria-label="Previous frame"
              onClick={() => setSelected((selected - 1 + totalFrames) % totalFrames)}
            >
              Prev
            </button>
            <button
              type="button"
              aria-label="Next frame"
              onClick={() => setSelected((selected + 1) % totalFrames)}
            >
              Next
            </button>
            <button type="button" onClick={() => setSelected(-1)}>
              Close
            </button>
          </div>
        )}
      </aside>
    </section>
  );
}
