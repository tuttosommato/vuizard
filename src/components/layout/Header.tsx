import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useAboutOverlay from "@/hooks/useAboutOverlay";
import { hasSeenAbout } from "@/utils/aboutSeen";

// The three levels of the app: the schools, one artist's works, one work. The last two
// lead to their list, and their label says what is there: the plural for the list to look
// through, "view" once one is open. The plural has a magnifying glass. On an open one, hovering,
// focusing or clicking its item shows a second button, named as the list, that leads back to it.
// Each is named after what one looks at there: the overview shows the artists by school.
const levels = [
  { to: "/", list: "Schools view", view: "Schools view" },
  { to: "/artist", list: "Artists", view: "Artist view" },
  { to: "/work", list: "Artworks", view: "Artwork view" },
];

function Magnifier() {
  return (
    <svg className="level-magnifier" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5 L14 14" />
    </svg>
  );
}

// Mounting or unmounting a heavy page (the overview most of all) blocks the main thread
// for a few hundred ms. Starting the navigation this long after the click lets the
// thumb's slide start first: it only uses transform, so it keeps running on the
// compositor while the page work blocks the main thread.
const NAV_HEAD_START_MS = 60;

export default function Header({
  levelsDisabled = false,
}: {
  levelsDisabled?: boolean; // the screen is too small for the pages: the switch is shown, inert
}) {
  const location = useLocation();
  const { open: aboutOpen, openAbout, closeAbout } = useAboutOverlay();
  // About opens by itself only for a direct entry at the root; whoever entered somewhere else
  // gets a discreet hint on its button until they have opened it (see utils/aboutSeen)
  const showAboutHint = !aboutOpen && !hasSeenAbout();
  const navigate = useNavigate();
  const isArtist = location.pathname.includes("artist");
  const isWork = location.pathname.includes("work");
  const activeIndex = isWork ? 2 : isArtist ? 1 : 0;
  // one artist or work is open, not its list: the address goes on past the level's own
  const isDetail = /^\/(artist|work)\/[^/]+/.test(location.pathname);
  // the search button asked for by a click (hover and focus show it by CSS alone)
  const [searchAsked, setSearchAsked] = useState(false);
  // The list's button moves as a label changes. Turning into a "view", it slides off the item,
  // uncovering the new label, and fades (.level-search-hint), to show where the search has
  // gone; that is over once played, or as soon as the pointer or the keyboard gets there. Leaving a
  // "view", it does the reverse (.level-search-return): it slides back over the item, which
  // goes on reading "view" until the button has covered it. Neither happens when moving from
  // one artist or work to another. Going from an artist to a work, or back, the two take
  // turns (.level-search-wait), so that the buttons don't cross.
  const viewIndex = isDetail ? activeIndex : -1;
  const [slide, setSlide] = useState({
    viewIndex,
    hinted: false,
    leaving: -1,
    waits: false, // kept after the other has landed: the animation is timed by it
  });
  if (slide.viewIndex !== viewIndex)
    setSlide({
      viewIndex,
      hinted: false,
      leaving: slide.viewIndex,
      waits: viewIndex > 0 && slide.viewIndex > 0,
    });
  const endHint = () => setSlide((s) => ({ ...s, hinted: true }));
  const isLeaving = (i: number) => !levelsDisabled && i === slide.leaving;
  const isView = (i: number) => (isDetail && i === activeIndex) || isLeaving(i);
  const labels = levels.map(({ list, view }, i) => (isView(i) ? view : list));
  // the magnifying glass marks what leads to a search: the plurals, never a "view"
  const searches = (i: number) => i > 0 && !isView(i);

  // The level just clicked, shown before the route has actually changed. It only counts
  // while we're still on the page it was clicked from, so it expires by itself once the
  // navigation lands (or never takes effect if it doesn't).
  const [pending, setPending] = useState<{
    index: number;
    fromPath: string;
  } | null>(null);
  const displayIndex =
    pending && pending.fromPath === location.pathname
      ? pending.index
      : activeIndex;

  // Once the route has changed, whatever way it did (the nav, the browser's arrows, a link in a
  // page), the click is over: left in place, it would come back to life whenever we returned to
  // the page it was made from, and the switch would show a level we are not on.
  const [lastPath, setLastPath] = useState(location.pathname);
  if (location.pathname !== lastPath) {
    setLastPath(location.pathname);
    setPending(null);
    setSearchAsked(false);
  }

  const handleLevelClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    to: string,
    index: number,
  ) => {
    // leave new-tab/new-window clicks to the browser
    if (levelsDisabled) {
      e.preventDefault();
      return;
    }
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();

    if (index === displayIndex) {
      navigate(to); // nothing to animate
      return;
    }
    setPending({ index, fromPath: location.pathname });
    setTimeout(() => navigate(to), NAV_HEAD_START_MS);
  };

  return (
    <nav id="nav">
      <button
        type="button"
        title="About"
        className={
          "button-link nav-about" + (showAboutHint ? " nav-about-hint" : "")
        }
        aria-expanded={aboutOpen}
        onClick={aboutOpen ? closeAbout : openAbout}
      >
        About
      </button>

      {/* Same idea as the table/ordering switches: one pill, a thumb that slides to the active option. Here the options are links, so the route is the state. */}
      <div
        className={
          "level-switch" + (levelsDisabled ? " level-switch-disabled" : "")
        }
        style={{ "--active-index": displayIndex } as React.CSSProperties}
      >
        {levels.map(({ to, list }, i) => {
          const hasSearch = !levelsDisabled && isDetail && i === activeIndex;
          return (
            <div
              key={to}
              className={
                "level-switch-item" +
                (hasSearch && searchAsked ? " level-search-asked" : "")
              }
              onMouseEnter={hasSearch ? endHint : undefined}
              onMouseLeave={() => setSearchAsked(false)}
              onFocus={hasSearch ? endHint : undefined}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                  setSearchAsked(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSearchAsked(false);
              }}
            >
              <Link
                to={to}
                className="level-switch-btn"
                title={hasSearch ? undefined : labels[i]}
                aria-current={i === activeIndex ? "page" : undefined}
                aria-expanded={hasSearch ? searchAsked : undefined}
                aria-disabled={levelsDisabled || undefined}
                tabIndex={levelsDisabled ? -1 : undefined}
                onClick={(e) => {
                  if (!hasSearch) return handleLevelClick(e, to, i);
                  // already at this level: the click only shows the way to the search
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  setSearchAsked(true);
                }}
              >
                <span className="level-label">
                  {labels[i]}
                  {searches(i) && <Magnifier />}
                </span>
              </Link>
              {(hasSearch || isLeaving(i)) && (
                <div
                  className={
                    "level-search" +
                    (isLeaving(i)
                      ? " level-search-return"
                      : slide.hinted
                        ? ""
                        : " level-search-hint" +
                          (slide.waits ? " level-search-wait" : ""))
                  }
                  onAnimationEnd={
                    isLeaving(i)
                      ? () => setSlide((s) => ({ ...s, leaving: -1 }))
                      : endHint
                  }
                >
                  <Link to={to} className="level-switch-btn">
                    <span className="level-label">
                      {list}
                      <Magnifier />
                    </span>
                  </Link>
                </div>
              )}
            </div>
          );
        })}
        {/* The thumb carries its own copy of the labels, in the light colour, and
            counter-slides them so each sits exactly over its link: the label colour
            then follows the thumb with no colour transition (those run on the main
            thread and stall whenever it's busy). Decorative: the links above are
            what's clickable and announced. */}
        <span className="level-switch-thumb" aria-hidden="true">
          <span className="level-switch-thumb-labels">
            {levels.map(({ to }, i) => (
              <span key={to}>
                <span className="level-label">
                  {labels[i]}
                  {searches(i) && <Magnifier />}
                </span>
              </span>
            ))}
          </span>
        </span>
      </div>
      {/*placeholder*/}
      <div></div>
    </nav>
  );
}
