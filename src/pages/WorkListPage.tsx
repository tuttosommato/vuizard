import { useMemo, useEffect, useState } from "react";
import {
  getWorksIndex,
  getWorksCounts,
  getWork,
  getAttributions,
} from "@/data/api";
import type { WorksIndex, WorkItem } from "@/types/works";
import "@/styles/shared.css";
import "@/styles/artist.css";
import WorkCardBody from "@/components/WorkCardBody";
import CardSkeleton, { SKELETON_COUNT } from "@/components/CardSkeleton";

const PAGE_SIZE = 100;

export default function WorksListPage() {
  const [index, setIndex] = useState<WorksIndex | null>(null);
  // how many attributions each work has: the list goes from the most to the fewest
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [query, setQuery] = useState("");
  const [rawQuery, setRawQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [prevQuery, setPrevQuery] = useState(query);
  const [worksById, setWorksById] = useState<Map<string, WorkItem>>(new Map());

  useEffect(() => {
    let canceled = false;
    getWorksIndex().then((i) => {
      if (!canceled) setIndex(i);
    });
    return () => {
      canceled = true;
    };
  }, []);

  useEffect(() => {
    let canceled = false;
    getWorksCounts().then((c) => {
      if (!canceled) setCounts(c);
    });
    return () => {
      canceled = true;
    };
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setQuery(rawQuery), 150);
    return () => clearTimeout(id);
  }, [rawQuery]);

  const filtered = useMemo(() => {
    if (!index) return [];
    const q = query.trim().toLowerCase();
    const matching = Object.entries(index).filter(([, label]) =>
      label.toLowerCase().includes(q),
    );
    // by decreasing number of attributions (the sort is stable: works with as many keep the
    // order of the index); without the counts, in the order of the index
    if (counts) {
      matching.sort(([a], [b]) => (counts[b] ?? 0) - (counts[a] ?? 0));
    }
    return matching;
  }, [index, query, counts]);

  if (query !== prevQuery) {
    setPrevQuery(query);
    setVisibleCount(PAGE_SIZE);
  }

  const visibleFiltered = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );
  const hasMore = visibleCount < filtered.length;

  useEffect(() => {
    const idsToFetch = visibleFiltered
      .map(([id]) => id)
      .filter((id) => !worksById.has(id));
    if (idsToFetch.length === 0) return;

    let canceled = false;
    Promise.all([
      Promise.all(idsToFetch.map((id) => getWork(id))),
      Promise.all(idsToFetch.map((id) => getAttributions(id))),
    ]).then(([works, attributions]) => {
      if (canceled) return;
      setWorksById((prev) => {
        const next = new Map(prev);
        idsToFetch.forEach((id, i) => {
          next.set(id, { id, work: works[i], attributions: attributions[i] });
        });
        return next;
      });
    });

    return () => {
      canceled = true;
    };
  }, [visibleFiltered, worksById]);

  return (
    <main className="list-page">
      <title>Browse artworks</title>
      <div className="list-page-header">
        <h1>
          Search and click on an artwork to visualise its attribution data
        </h1>
        <input
          className="list-page-search"
          type="search"
          placeholder="Search artwork..."
          value={rawQuery}
          onChange={(e) => setRawQuery(e.target.value)}
        />
      </div>
      <div className="list-page-content">
        <div className="card-grid-2col" aria-busy={index === null}>
          {index === null &&
            Array.from({ length: SKELETON_COUNT }, (_, i) => (
              <CardSkeleton key={i} kind="work" index={i} />
            ))}
          {visibleFiltered.map(([id], i) => {
            const workItem = worksById.get(id);
            // a card whose data is still on its way is a placeholder, not a bare title
            return workItem ? (
              <div key={id} className="work-card">
                <WorkCardBody
                  workItem={workItem}
                  isList={true}
                  to={`/work/${id}`}
                />
              </div>
            ) : (
              <CardSkeleton key={id} kind="work" index={i} />
            );
          })}
        </div>
        {hasMore && (
          <button
            className="button-link load-more-button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          >
            Load more
          </button>
        )}
      </div>
    </main>
  );
}
