import { useRef, useState } from "react";
import SpaceBackground from "./components/SpaceBackground";
import RocketRail from "./components/RocketRail";
import IntroCountdown from "./components/IntroCountdown";
import RotateToLandscape, { isPortraitPhoneViewport } from "./components/RotateToLandscape";
import SiteWalkthrough from "./components/SiteWalkthrough";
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
  const [introDone, setIntroDone] = useState(false);
  const [portraitBlocked, setPortraitBlocked] = useState(isPortraitPhoneViewport);
  const prizeRef = useRef({ active: false, broken: false, clicks: 0, maxClicks: 6, replayNonce: 0, shake: 0 });
  const psRef = useRef({ active: false, broken: false, clicks: 0, maxClicks: 6, replayNonce: 0, shake: 0, hoveredIdx: -1 });
  const themeRef = useRef({ active: false, delta: 0, isRevealed: false });
  const timelineRef = useRef(null);
  const galleryRef = useRef({ active: false, delta: 0, selected: -1, camPos: null, camLook: null, onSelect: null });
  const teamRef = useRef(null);
  const faqRef = useRef({ active: false, delta: 0, selected: -1, camPos: null, camLook: null, onSelect: null });
  const onRailNavigateRef = useRef(null);

  return (
    <SpaceBackground scrollRef={spaceScrollRef} prizeRef={prizeRef} psRef={psRef} themeRef={themeRef} galleryRef={galleryRef} faqRef={faqRef}>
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
      />

      <RocketRail
        progress={progress}
        activeIndex={activeIndex}
        isThrusting={isThrusting}
        onNavigate={(idx) => {
          onRailNavigateRef.current?.();
          jumpToPage(idx);
        }}
      />

      <SiteWalkthrough
        enabled={introDone && !portraitBlocked}
        activeIndex={activeIndex}
        jumpToPage={jumpToPage}
        manualInterruptRef={manualInterruptRef}
        timelineRef={timelineRef}
        galleryRef={galleryRef}
        prizeRef={prizeRef}
        teamRef={teamRef}
        faqRef={faqRef}
        onRailNavigateRef={onRailNavigateRef}
      />

      <span className="corner-mark" aria-hidden="true">(SS)</span>

      {!introDone && !portraitBlocked && <IntroCountdown onDone={() => setIntroDone(true)} />}

      <RotateToLandscape onStatusChange={setPortraitBlocked} />
    </SpaceBackground>
  );
}
