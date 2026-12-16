import { useEffect, useRef, useState } from "react";
import SpaceBackground from "./components/SpaceBackground";
import RocketRail from "./components/RocketRail";
import IntroCountdown from "./components/IntroCountdown";
import LandscapeWarning, { isPortraitPhone } from "./components/LandscapeWarning";
import SiteWalkthrough from "./components/SiteWalkthrough";
import SelectionCriteriaModal from "./components/SelectionCriteriaModal";
import HomePage from "./pages/HomePage";
import AboutPage from "./pages/AboutPage";
import SponsorsPage from "./pages/SponsorsPage";
import ThemesPage from "./pages/ThemesPage";
import TimelinePage from "./pages/TimelinePage";
import GalleryPage from "./pages/GalleryPage";
import PrizesPage from "./pages/PrizesPage";
import TeamPage from "./pages/TeamPage";
import FaqPage from "./pages/FaqPage";
import VenuePage from "./pages/VenuePage";
import { PAGES } from "./config";
import { useSpaceScroll } from "./hooks/useSpaceScroll";

export default function App() {
  const {
    spaceScrollRef,
    interceptScrollRef,
    manualInterruptRef,
    progress,
    activeIndex,
    isThrusting,
    jumpToPage,
  } = useSpaceScroll();
  const [readyToStart, setReadyToStart] = useState(() => !isPortraitPhone());
  const [introDone, setIntroDone] = useState(false);
  const [venueOpaque, setVenueOpaque] = useState(false);
  const [criteriaOpen, setCriteriaOpen] = useState(false);
  const visitedThemesRef = useRef(false);
  const criteriaShownRef = useRef(false);

  useEffect(() => {
    if (!readyToStart || !introDone) return;
    if (activeIndex === 3) {
      visitedThemesRef.current = true;
    } else if (visitedThemesRef.current && !criteriaShownRef.current) {
      criteriaShownRef.current = true;
      setCriteriaOpen(true);
    }
  }, [readyToStart, introDone, activeIndex]);

  useEffect(() => {
    const syncOrientation = () => {
      window.scrollTo(0, 0);
      [50, 200].forEach((ms) => setTimeout(() => window.dispatchEvent(new Event("resize")), ms));
    };
    window.addEventListener("orientationchange", syncOrientation);
    return () => window.removeEventListener("orientationchange", syncOrientation);
  }, []);
  const prizeRef = useRef({ active: false, broken: false, clicks: 0, maxClicks: 6, replayNonce: 0, shake: 0 });
  const psRef = useRef({ active: false, broken: false, clicks: 0, maxClicks: 6, replayNonce: 0, shake: 0, hoveredIdx: -1 });
  const themeRef = useRef({ active: false, delta: 0, isRevealed: false });
  const timelineRef = useRef(null);
  const galleryRef = useRef({ active: false, delta: 0, selected: -1, camPos: null, camLook: null, onSelect: null });
  const teamRef = useRef(null);
  const faqRef = useRef({ active: false, delta: 0, selected: -1, camPos: null, camLook: null, onSelect: null });
  const onRailNavigateRef = useRef(null);

  return (
    <>
      <SpaceBackground scrollRef={spaceScrollRef} prizeRef={prizeRef} psRef={psRef} themeRef={themeRef} galleryRef={galleryRef} faqRef={faqRef} pause3D={venueOpaque}>
        <HomePage progress={progress} totalPages={PAGES.length} />

        <AboutPage progress={progress} totalPages={PAGES.length} />

        <SponsorsPage progress={progress} totalPages={PAGES.length} />

        <ThemesPage progress={progress} totalPages={PAGES.length} psRef={psRef} themeRef={themeRef} />

        <TimelinePage
          progress={progress}
          totalPages={PAGES.length}
          spaceScrollRef={spaceScrollRef}
          timelineRef={timelineRef}
        />

        <GalleryPage
          progress={progress}
          totalPages={PAGES.length}
          galleryRef={galleryRef}
        />

        <PrizesPage
          progress={progress}
          totalPages={PAGES.length}
          prizeRef={prizeRef}
        />

        <TeamPage
          progress={progress}
          totalPages={PAGES.length}
          spaceScrollRef={spaceScrollRef}
          interceptScrollRef={interceptScrollRef}
          teamRef={teamRef}
        />

        <FaqPage
          progress={progress}
          totalPages={PAGES.length}
          faqRef={faqRef}
        />

        <VenuePage
          progress={progress}
          totalPages={PAGES.length}
          onOpaqueChange={setVenueOpaque}
        />

        <RocketRail
          progress={progress}
          activeIndex={activeIndex}
          isThrusting={isThrusting}
          onNavigate={(idx) => {
            if (onRailNavigateRef.current?.(idx)) return;
            jumpToPage(idx);
          }}
        />

        <SiteWalkthrough
          enabled={readyToStart && introDone}
          activeIndex={activeIndex}
          jumpToPage={jumpToPage}
          manualInterruptRef={manualInterruptRef}
          timelineRef={timelineRef}
          galleryRef={galleryRef}
          prizeRef={prizeRef}
          teamRef={teamRef}
          faqRef={faqRef}
          onRailNavigateRef={onRailNavigateRef}
          externalPause={criteriaOpen}
          onWalkthroughStart={() => {
            visitedThemesRef.current = false;
            criteriaShownRef.current = false;
            setCriteriaOpen(false);
          }}
          onThemesExit={() => {
            if (!criteriaShownRef.current) {
              criteriaShownRef.current = true;
              setCriteriaOpen(true);
              return true;
            }
            return false;
          }}
        />

        <span className="corner-mark" aria-hidden="true">(SS)</span>

        {readyToStart && !introDone && <IntroCountdown onDone={() => setIntroDone(true)} />}
      </SpaceBackground>

      {!readyToStart && (
        <LandscapeWarning
          onLandscapeReady={() => setReadyToStart(true)}
          onDismiss={() => setReadyToStart(true)}
        />
      )}

      {criteriaOpen && (
        <SelectionCriteriaModal onClose={() => setCriteriaOpen(false)} />
      )}
    </>
  );
}
