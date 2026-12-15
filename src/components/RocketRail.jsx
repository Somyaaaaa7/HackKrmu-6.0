import { PAGES } from "../config";
import "./RocketRail.css";

/**
 * Fixed right-side cosmic flight rail aligned with page progress.
 * Starts at the bottom launchpad waypoint (Home) and flies upward as you scroll forward.
 */
export default function RocketRail({ progress = 0, activeIndex = 0, isThrusting = false, onNavigate }) {
  const maxIdx = Math.max(PAGES.length - 1, 1);
  // Clamp smoothly inside [0 .. maxIdx] (wrapping smoothly during the final transition back to Home)
  const railRatio =
    progress <= maxIdx
      ? progress / maxIdx
      : Math.max(0, 1 - (progress - maxIdx));

  const bottomPct = Math.min(100, Math.max(0, railRatio * 100));

  return (
    <aside className="rocket-rail" aria-label="Page Flight Progress">
      <div className="rocket-track">
        {/* Lit flight trace from bottom up to rocket (GPU scaleY, zero layout thrash) */}
        <div
          className="rocket-trace"
          style={{ transform: `scaleY(${(bottomPct / 100).toFixed(4)})` }}
          aria-hidden="true"
        />

        {/* Waypoint reticles aligned with each page (0 at bottom -> N-1 at top) */}
        {PAGES.map((page, idx) => {
          const wpBottomPct = (idx / maxIdx) * 100;
          const isActive = idx === activeIndex;
          const isPassed = railRatio >= idx / maxIdx - 0.02;

          return (
            <button
              key={page.id}
              type="button"
              className={`rocket-wp ${isActive ? "is-active" : ""} ${isPassed ? "is-passed" : ""}`}
              style={{ bottom: `${wpBottomPct}%` }}
              onClick={() => onNavigate?.(idx)}
              aria-label={`Jump to ${page.label}`}
            >
              <span className="wp-reticle" aria-hidden="true">
                <i className="wp-dot tl" />
                <i className="wp-dot tr" />
                <i className="wp-dot center" />
                <i className="wp-dot bl" />
                <i className="wp-dot br" />
              </span>
              <span className="wp-label">{page.label}</span>
            </button>
          );
        })}

        {/* Pixel-art Rocket Ship moved strictly on GPU compositor */}
        <div
          className="rocket-ship-track"
          style={{ transform: `translate3d(0, ${(-bottomPct).toFixed(3)}%, 0)` }}
          aria-hidden="true"
        >
        <div className={`rocket-ship ${isThrusting ? "is-thrusting" : ""}`}>
          <svg width="30" height="38" viewBox="0 0 15 19" fill="none" shapeRendering="crispEdges">
            {/* Floating pixel smoke puffs (bottom-left & right-side matching reference) */}
            <g className="rocket-puffs">
              <rect x="0" y="13" width="2" height="1" fill="rgba(255,255,255,0.65)" />
              <rect x="0" y="14" width="1" height="2" fill="rgba(255,255,255,0.65)" />
              <rect x="2" y="14" width="1" height="2" fill="rgba(255,255,255,0.65)" />
              <rect x="1" y="16" width="1" height="1" fill="rgba(255,255,255,0.65)" />

              <rect x="12" y="5" width="2" height="1" fill="rgba(255,255,255,0.65)" />
              <rect x="12" y="6" width="1" height="2" fill="rgba(255,255,255,0.65)" />
              <rect x="14" y="6" width="1" height="2" fill="rgba(255,255,255,0.65)" />
              <rect x="13" y="8" width="1" height="1" fill="rgba(255,255,255,0.65)" />
            </g>

            {/* Exhaust ring & flickering thrust flame */}
            <g className="rocket-flame">
              <rect x="6" y="14" width="3" height="1" fill="#ffffff" />
              <rect x="5" y="15" width="1" height="1" fill="#ffffff" />
              <rect x="9" y="15" width="1" height="1" fill="#ffffff" />
              <rect x="6" y="16" width="3" height="1" fill="#d4d4d8" />
              <rect x="7" y="17" width="1" height="2" fill="#a1a1aa" />
            </g>

            {/* Rocket Hull (crisp white outer silhouette, black cockpit & chevron) */}
            <rect x="7" y="0" width="1" height="1" fill="#ffffff" />
            <rect x="6" y="1" width="3" height="1" fill="#ffffff" />
            <rect x="5" y="2" width="5" height="2" fill="#ffffff" />
            <rect x="5" y="4" width="5" height="6" fill="#ffffff" />

            {/* Cockpit window & inner mark */}
            <rect x="6" y="4" width="3" height="3" fill="#000000" />
            <rect x="7" y="5" width="1" height="1" fill="#ffffff" />
            <rect x="6" y="8" width="1" height="1" fill="#000000" />
            <rect x="8" y="8" width="1" height="1" fill="#000000" />
            <rect x="7" y="9" width="1" height="1" fill="#000000" />

            {/* Side fins / boosters */}
            <rect x="4" y="8" width="1" height="4" fill="#ffffff" />
            <rect x="10" y="8" width="1" height="4" fill="#ffffff" />
            <rect x="3" y="10" width="1" height="2" fill="#ffffff" />
            <rect x="11" y="10" width="1" height="2" fill="#ffffff" />

            {/* Thruster base */}
            <rect x="5" y="10" width="5" height="3" fill="#ffffff" />
            <rect x="6" y="11" width="3" height="2" fill="#000000" />
          </svg>
        </div>
        </div>
      </div>
    </aside>
  );
}
