import type { Artist } from "@/types/artists";
import type { AuthorsCoBundle } from "@/types/coOccurrences";
import { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { getAllAuthors, getAllAuthorsCo } from "@/data/api";
import LoadingScreen from "@/components/LoadingScreen";
import PackingVis from "@/components/overview/PackingVis";
import PackingLegend from "@/components/overview/PackingLegend";
import "@/styles/shared.css";
import "@/styles/overview.css";
import {
  OverviewFilterProvider,
  useOverviewFilter,
} from "@/stores/OverviewFilterContext";
import Switch from "@/components/work/Switch";
import ArtistCard from "@/components/overview/ArtistCard";
import { getArtistTotal } from "@/utils/getArtistTotal";
import {
  OverviewSelectionProvider,
  useOverviewSelection,
} from "@/stores/OverviewSelectionContext";
import SelectedWorksList, { getSharedWorkIds } from "@/components/overview/SelectedWorksList";
import { getHighlightedIds } from "@/utils/coOccurrences";
import useAboutOverlay from "@/hooks/useAboutOverlay";
import useIdleHoverDemo from "@/hooks/useIdleHoverDemo";

type LoadState =
  | { status: "loading" }
  | {
      status: "loaded";
      artists: Record<string, Artist>;
      coOccurrences: AuthorsCoBundle;
    }
  | { status: "error"; message: string };

export default function OverviewPage() {
  const [loadState, setLoadState] = useState<LoadState>({
    status: "loading",
  });

  useEffect(() => {
    let canceled = false;
    Promise.all([getAllAuthors(), getAllAuthorsCo()])
      .then(([allAuthors, authorsCo]) => {
        if (canceled) return;
        setLoadState({
          status: "loaded",
          artists: allAuthors,
          coOccurrences: authorsCo,
        });
      })
      .catch((e: unknown) => {
        if (canceled) return;
        setLoadState({
          status: "error",
          message:
            e instanceof Error
              ? e.message
              : "Failed to load artists and co-occurrence data.",
        });
      });
    return () => {
      canceled = true;
    };
  }, []);

  if (loadState.status === "error") {
    return (
      <>
        <title>Error</title>
        <main>
          <h1>Could not load artist and co-occurrences</h1>
          <p role="alert" style={{ color: "var(--color-discarded)" }}>
            {loadState.message}
          </p>
        </main>
      </>
    );
  }

  if (loadState.status === "loading") {
    return (
      <main>
        <LoadingScreen />
      </main>
    );
  }

  const temps = Object.values(loadState.artists)
    .map((w) => w.cultural_context_info.century_bucket)
    .filter((temp): temp is number => temp !== null);
  const tempBounds = [Math.min(...temps), Math.max(...temps)] as [
    number,
    number,
  ];

  return (
    <>
      <OverviewFilterProvider
        tempBounds={tempBounds}
        artists={loadState.artists}
      >
        <OverviewSelectionProvider>
          <OverviewPageContent
            artists={loadState.artists}
            coOccurrences={loadState.coOccurrences}
          />
        </OverviewSelectionProvider>
      </OverviewFilterProvider>
    </>
  );
}

const isAnonimo = (artist: Artist) => /^anonimo\b/i.test(artist.name);

function OverviewPageContent({
  artists,
  coOccurrences,
}: {
  artists: Record<string, Artist>;
  coOccurrences: AuthorsCoBundle;
}) {
  const sortedArtists = useMemo(
    () =>
      Object.values(artists).sort(
        (a, b) =>
          Number(isAnonimo(a)) - Number(isAnonimo(b)) || // "Anonimo ..." last
          getArtistTotal(b) - getArtistTotal(a),
      ),
    [artists],
  );

  const { selectedIds, toggle, triggerNewSelection } = useOverviewSelection();
  const cardsRef = useRef<HTMLDivElement>(null);

  // The right column is one list at a time: the artists, or (with something selected) the works
  // the selected artists share. Without a selection it is always the artists.
  const [listTab, setListTab] = useState<"artists" | "works">("artists");
  if (selectedIds.size === 0 && listTab !== "artists") setListTab("artists");
  const sharedWorkIds = useMemo(
    () => getSharedWorkIds(artists, selectedIds),
    [artists, selectedIds],
  );

  // a new selection puts its card at the top of the list: go up to it, whatever the scroll
  useEffect(() => {
    if (!triggerNewSelection) return;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    cardsRef.current?.scrollTo({
      top: 0,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [triggerNewSelection]);

  // Arriving from an artist's page ("View in artists overview") with ?artist=<id>: that artist
  // starts out selected. The parameter is used up (removed from the address) so that a
  // reload or a later visit doesn't redo it, and it is only applied once (React's dev mode
  // runs effects twice, which would select and then deselect).
  const [searchParams, setSearchParams] = useSearchParams();
  const artistParam = searchParams.get("artist");
  // remembered from the first render, since the parameter is removed a moment later
  const [arrivedForArtist] = useState(artistParam !== null);
  const artistParamApplied = useRef(false);
  useEffect(() => {
    if (artistParam === null || artistParamApplied.current) return;
    artistParamApplied.current = true;
    if (artists[artistParam]) toggle(artistParam);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("artist");
        return next;
      },
      { replace: true },
    );
  }, [artistParam, artists, toggle, setSearchParams]);
  const {
    isArtistFilteredOut,
    matchingIds,
    query,
    tempRange,
    tempBounds,
    present,
    noDatesFilter,
  } = useOverviewFilter();

  // a hint that hovering the circles does something; not while the About overlay covers the
  // page, nor while a filter is on (a search typed, a narrowed century range, or the artists
  // of unknown dating switched off), nor while any artist is selected
  const { open: aboutOpen } = useAboutOverlay();
  const filtersActive =
    query.trim() !== "" ||
    !noDatesFilter ||
    tempRange[0] !== tempBounds[0] ||
    tempRange[1] !== present;
  useIdleHoverDemo({
    artists,
    paused: aboutOpen || filtersActive || selectedIds.size > 0,
    playOnOpen: !arrivedForArtist,
  });

  const highlightedIds = useMemo(
    () => getHighlightedIds(selectedIds, coOccurrences),
    [selectedIds, coOccurrences],
  );

  const visibleArtists = useMemo(() => {
    // The century filter and the search apply to the list as they do to the circles. The
    // selected artists stay whatever the filters say, so they can still be deselected here.
    const passesFilters = (artist: Artist) =>
      selectedIds.has(artist.id) ||
      (!isArtistFilteredOut(
        artist.cultural_context_info.century_bucket ?? null,
      ) &&
        (matchingIds === null || matchingIds.has(artist.id)));

    if (selectedIds.size === 0) return sortedArtists.filter(passesFilters);

    const selectionOrder = [...selectedIds]; // insertion order = selection order
    const rankOf = (id: string) => selectionOrder.indexOf(id); // -1 if not selected

    return sortedArtists
      .filter(
        (artist) => highlightedIds.has(artist.id) && passesFilters(artist),
      )
      .sort((a, b) => {
        const rankA = rankOf(a.id);
        const rankB = rankOf(b.id);
        if (rankA !== -1 && rankB !== -1) return rankA - rankB; // both selected: earlier-selected first
        if (rankA !== -1) return -1; // a selected, b isn't: a goes first
        if (rankB !== -1) return 1; // b selected, a isn't: b goes first
        return 0; // neither selected: leave as-is
      });
  }, [
    sortedArtists,
    selectedIds,
    highlightedIds,
    isArtistFilteredOut,
    matchingIds,
  ]);

  // with one artist selected: how many others appear with them; with several, the list
  // holds the selected ones followed by who appears with all of them, so both are counted
  const nOthers = visibleArtists.length - selectedIds.size;
  const artistsTitle =
    selectedIds.size === 0
      ? `${visibleArtists.length} artist${visibleArtists.length !== 1 ? "s" : ""}`
      : selectedIds.size === 1
        ? `${nOthers} artist${nOthers !== 1 ? "s" : ""} appearing in works with ${
            artists[[...selectedIds][0]]?.name
          }`
        : `${selectedIds.size} selected + ${nOthers} appearing in works with all the selected`;

  return (
    <>
      <title>Artists overview</title>
      <meta
        name="description"
        content="Overview of all artists in the catalogue."
      />

      <main className="overview-layout page-layout">
        <div className="overview-left page-side-panel side-panel-glass">
          <div className="overview-header">
            <p>Navigate the artists through their</p>
            <h1>Cultural contexts</h1>
            <p className="overview-header-description">
              Each <span className="keyword">circle</span> is an <span className="keyword">artist</span>, grouped
              in the <span className="keyword">cultural contexts</span> that
              define their artistic practice. An artist who belongs to{" "}
              <span className="keyword">more than one context</span> appears once in
              each.
            </p>
          </div>
          <PackingLegend />
        </div>
        <div className="overview-vis-cnt">
          <PackingVis artists={artists} coOccurrences={coOccurrences} />
        </div>
        <div className="overview-right">
          {selectedIds.size > 0 && (
            <>
              {/* the selected artists, each removable: the selection stays in view whichever
                  list is shown */}
              <ul className="overview-selection" aria-label="Selected artists">
                {[...selectedIds].map((id) => (
                  <li key={id}>
                    <button
                      type="button"
                      className="overview-selection-chip"
                      aria-label={`Deselect ${artists[id]?.name}`}
                      onClick={() => toggle(id)}
                    >
                      <span className="overview-selection-name">
                        {artists[id]?.name}
                      </span>
                      <span aria-hidden="true">×</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="overview-tabs">
                <Switch
                  currentState={listTab}
                  setNewState={setListTab}
                  options={[
                    {
                      value: "artists",
                      label: `Artists ${visibleArtists.length.toLocaleString("en")}`,
                    },
                    {
                      value: "works",
                      label: `Works ${sharedWorkIds.length.toLocaleString("en")}`,
                    },
                  ]}
                />
              </div>
            </>
          )}
          <div
            ref={cardsRef}
            className="overview-cards-cnt page-side-panel"
          >
            {listTab === "works" && selectedIds.size > 0 ? (
              <SelectedWorksList
                key={[...selectedIds].join(",")}
                artists={artists}
                selectedIds={selectedIds}
                workIds={sharedWorkIds}
              />
            ) : (
              <>
                <h3 className="work-list-stats-title">{artistsTitle}</h3>
                {visibleArtists.map((artist) => (
                  <ArtistCard key={artist.id} artist={artist} />
                ))}
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
