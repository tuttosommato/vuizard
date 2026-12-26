import { legendStep } from "@/utils/legendAppear";
import type {
  AttributionsBundle,
  AuthorSimilarity,
} from "@/types/attributions";
import BackgroundArcs from "@/components/work/attributions/debateVis/BackgroundArcs";
import AttributionsGroup from "@/components/work/attributions/debateVis/AttributionsGroup";
import {
  authoritativenessOrdering,
  labelEndPoint,
  slotRotationDeg,
  standardOrdering,
} from "@/components/work/attributions/debateVis/geometry";
import useLabelsEnd from "@/hooks/useLabelsEnd";
import useShortWindow from "@/hooks/useShortWindow";
import { useEffect, useMemo, useRef, useState, Fragment } from "react";
import { useHighlight } from "@/stores/HighlightContext";
import {
  VIEW_W,
  VIEW_H,
  center,
  centerX,
  centerY,
  outerX,
} from "@/components/work/attributions/debateVis/constants";
import VisLegend from "@/components/work/attributions/debateVis/VisLegend";
import AxisLegend from "@/components/work/attributions/debateVis/AxisLegend";
import RankingTooltip, {
  type RankingTab,
} from "@/components/work/attributions/debateVis/RankingTooltip";
import ArrowMarkerDef from "@/components/ArrowMarkerDef";
import {
  attributionIdsByCompositeId,
  circleTypeFor,
  reasonsByRank,
  representativeAuthor,
} from "@/components/work/attributions/utils";
import Switch from "@/components/work/Switch";

// a drawable connection line between two attributions
type LinkSpec = {
  a: string;
  b: string;
  stroke: string;
  strokeWidth: number;
  className: string;
};

// A similarity link between two authors is drawn when their npmi (how much more often they appear
// together than chance would have it) is high enough, and when it rests on enough works: npmi
// rewards rare pairs, so two authors who share a single work can score high on very little.
const similarity_threshold = 0.35; // minimum npmi for a similarity link to be drawn
const similarity_min_count = 2; // minimum raw number of works the two authors share (count_ab)
const isSimilar = (s: AuthorSimilarity) =>
  s.npmi > similarity_threshold && s.count_ab >= similarity_min_count;
const ROTATION_DURATION_MS = 400;

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const LEFT_MARGIN = 120; // for horizontal viewbox on debate vis in order to fit legend axis labels
// the same, for the larger labels of a short and of a very short window (see work.css)
const LEFT_MARGINS = [LEFT_MARGIN, 175, 230];

export default function DebateVis({
  currentAttributions,
}: {
  currentAttributions: AttributionsBundle;
}) {
  const leftMargin = LEFT_MARGINS[useShortWindow()];

  // The explanation behind the "?" next to the axis and the one next to the ordering switch: the
  // same tooltip, opened on the tab of the thing each one stands by. Its position is worked out
  // once, from the trigger's place when it opens, so a resize closes it.
  const [info, setInfo] = useState<{ tab: RankingTab; x: number } | null>(null);
  const toggleInfo = (tab: RankingTab, anchor: DOMRect) =>
    setInfo((prev) => (prev ? null : { tab, x: anchor.right }));
  useEffect(() => {
    if (!info) return;
    const close = () => setInfo(null);
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, [info]);

  // data and fetching
  const {
    attributions,
    author_similarities, // author-to-author similarity scores (npmi), keyed by composite_id
    implicit_relations, // [composite_id, composite_id][] — same-artist link (directly involved in the connected attributions)
    master_relations, // [composite_id, composite_id][] — same-artist link between the artist itself and one anonymous related to the artist
  } = currentAttributions;

  // Base ordering
  const [activeOrdering, setActiveOrdering] = useState<
    "standard" | "authoritativeness"
  >("standard");

  // When the two orderings give the same sequence for this work, the switch changes nothing in
  // the picture: it answers with a small wobble of the attributions and a note, so that the
  // click is seen not to have gone unheard.
  const orderingsAreSame = useMemo(() => {
    const standard = standardOrdering(attributions);
    const byAuthority = authoritativenessOrdering(attributions);
    return standard.every(
      (attr, i) => attr.attribution_id === byAuthority[i].attribution_id,
    );
  }, [attributions]);
  const [nudge, setNudge] = useState(0); // counts the wobbles; its parity restarts the animation
  const [sameNote, setSameNote] = useState(false);
  const noteTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);
  const changeOrdering = (next: "standard" | "authoritativeness") => {
    if (next === activeOrdering) return;
    setActiveOrdering(next);
    if (!orderingsAreSame) return;
    setNudge((n) => n + 1);
    setSameNote(true);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setSameNote(false), 2600);
  };

  const orderedAttributions = useMemo(() => {
    if (activeOrdering === "standard") return standardOrdering(attributions);
    if (activeOrdering === "authoritativeness")
      return authoritativenessOrdering(attributions);
    return attributions;
  }, [activeOrdering, attributions]);

  // composite_id -> every attribution_id that has an author with that composite_id
  const attributionIdsForComposite = useMemo(
    () => attributionIdsByCompositeId(attributions),
    [attributions],
  );

  //
  // hover-driven highlighting and clustering
  //
  const highlightedId = useHighlight().highlightedId;

  const highlightMembers = useMemo(() => {
    if (!highlightedId) return null;
    const cluster = new Set<string>();

    const addRelated = (compositeA: string, compositeB: string) => {
      const aIds = attributionIdsForComposite[compositeA] ?? [];
      const bIds = attributionIdsForComposite[compositeB] ?? [];
      // if the hovered attribution is one of compositeA's attributions,
      // every attribution belonging to compositeB is "related" (and vice versa).
      if (aIds.includes(highlightedId)) bIds.forEach((id) => cluster.add(id));
      if (bIds.includes(highlightedId)) aIds.forEach((id) => cluster.add(id));
    };

    author_similarities.forEach((s) => {
      if (isSimilar(s)) addRelated(s.a, s.b);
    });
    implicit_relations.forEach(([a, b]) => addRelated(a, b));
    master_relations.forEach(([a, b]) => addRelated(a, b));
    return cluster;
  }, [
    highlightedId,
    author_similarities,
    implicit_relations,
    master_relations,
    attributionIdsForComposite,
  ]);

  const clusterMembers = useMemo(() => {
    if (!highlightedId) return null;
    const cluster = new Set<string>();
    cluster.add(highlightedId);

    const addRelated = (compositeA: string, compositeB: string) => {
      const aIds = attributionIdsForComposite[compositeA] ?? [];
      const bIds = attributionIdsForComposite[compositeB] ?? [];
      if (aIds.includes(highlightedId)) bIds.forEach((id) => cluster.add(id));
      if (bIds.includes(highlightedId)) aIds.forEach((id) => cluster.add(id));
    };

    implicit_relations.forEach(([a, b]) => addRelated(a, b));
    master_relations.forEach(([a, b]) => addRelated(a, b));

    return cluster;
  }, [
    highlightedId,
    implicit_relations,
    master_relations,
    attributionIdsForComposite,
  ]);

  // reorders the base ordering around the hovered attribution
  // cluster members get pulled adjacent to it while everything else pushed further away
  const highlightedAttributions = useMemo(() => {
    if (!highlightedId) return orderedAttributions;
    const anchorIdx = orderedAttributions.findIndex(
      (a) => a.attribution_id === highlightedId,
    );
    const above = orderedAttributions.slice(0, anchorIdx);
    const below = orderedAttributions.slice(anchorIdx + 1);
    return [
      ...above.filter((a) => !clusterMembers?.has(a.attribution_id)),
      ...above.filter((a) => clusterMembers?.has(a.attribution_id)),
      orderedAttributions[anchorIdx],
      ...below.filter((a) => clusterMembers?.has(a.attribution_id)),
      ...below.filter((a) => !clusterMembers?.has(a.attribution_id)),
    ];
  }, [orderedAttributions, highlightedId, clusterMembers]);

  //
  // Geometry: target angle/slot per attribution, keyed by id (never by array position — the render loop below stays in a stable order, so
  // "target" here means "wherever this attribution SHOULD end up", independent of where it currently is.)
  //
  const rotations = useMemo(
    () =>
      highlightedAttributions.map((_, i) =>
        slotRotationDeg(i, highlightedAttributions.length),
      ),
    [highlightedAttributions],
  );

  const targetRotationByAttributionId = useMemo(() => {
    const map = new Map<string, number>();
    highlightedAttributions.forEach((attr, i) => {
      map.set(attr.attribution_id, rotations[i]);
    });
    return map;
  }, [highlightedAttributions, rotations]);

  const slotIndexByAttributionId = useMemo(() => {
    const map = new Map<string, number>();
    highlightedAttributions.forEach((attr, i) => {
      map.set(attr.attribution_id, i);
    });
    return map;
  }, [highlightedAttributions]);

  const { labelsRef, labelsGeometry } = useLabelsEnd(
    highlightedAttributions,
    rotations,
  );

  //
  // Connection curves (author_similarities / implicit_relations / master_relations)
  // Expanded from author-level (composite_id) relations into one LinkSpec per attribution-pair combination,
  // since the same author can appear in multiple attributions for this work
  //
  const linkSpecs: LinkSpec[] = useMemo(() => {
    const specs: LinkSpec[] = [];

    const expand = (
      compositeA: string,
      compositeB: string,
      stroke: string,
      strokeWidth: number,
      className: string,
    ) => {
      const aIds = attributionIdsForComposite[compositeA] ?? [];
      const bIds = attributionIdsForComposite[compositeB] ?? [];
      // Two authors of the same attribution (one record with both: "X & Y") would make a link
      // from the attribution to itself, drawn as a line that goes out and comes back along itself:
      // they are already together on one label, so there is nothing to connect.
      aIds.forEach((a) =>
        bIds.forEach((b) => {
          if (a !== b) specs.push({ a, b, stroke, strokeWidth, className });
        }),
      );
    };

    author_similarities.forEach((l) => {
      if (isSimilar(l)) {
        expand(
          l.a,
          l.b,
          "var(--color-text)",
          l.npmi * 5,
          "similarity artist-connection",
        );
      }
    });
    implicit_relations.forEach(([a, b]) =>
      expand(a, b, "var(--color-link-1)", 1, "same-artist artist-connection"),
    );
    master_relations.forEach(([a, b]) =>
      expand(
        a,
        b,
        "var(--color-link-2)",
        1,
        "master-relations artist-connection",
      ),
    );

    return specs;
  }, [
    author_similarities,
    implicit_relations,
    master_relations,
    attributionIdsForComposite,
  ]);

  //
  // Animation: tween rotations from wherever they currently are to their targets, via requestAnimationFrame, driven into React state so both the
  // attribution groups and the connection curves re-render from the same live interpolated values every frame
  //
  const [interpolatedRotations, setInterpolatedRotations] = useState<
    Map<string, number>
  >(new Map());
  const currentRotationsRef = useRef(new Map<string, number>());
  const rafId = useRef<number | null>(null);
  const hasInitialized = useRef(false);

  // define legendKeys to render the legend conditionally
  const legendKeys = useMemo(() => {
    const keys = new Set<string>();

    attributions.forEach((attr) => {
      keys.add(attr.type); // "accepted" | "discarded"
      keys.add(circleTypeFor(attr)); // "artist" | "recognised" | "unrecognised" | "anonym"
      if (reasonsByRank(attr.reasons).some((g) => g.reasons.length > 1))
        keys.add("multiple-reasons"); // several reasons at the same level: a stack of circles

      const u = representativeAuthor(attr).u_qualifier;
      if (!u) keys.add("confident");
      else if (u === "?") keys.add("probable");
      else keys.add("uncertain");
    });

    if (author_similarities.some(isSimilar)) {
      keys.add("similar");
    }
    if (implicit_relations.length > 0) keys.add("same-artist");
    if (master_relations.length > 0) keys.add("artist-anonym");

    return keys;
  }, [attributions, author_similarities, implicit_relations, master_relations]);

  useEffect(() => {
    // First run: nothing to animate from yet — snap straight to target.
    if (!hasInitialized.current) {
      const initial = new Map(targetRotationByAttributionId);
      currentRotationsRef.current = initial;
      setInterpolatedRotations(initial);
      hasInitialized.current = true;
      return;
    }

    // Interrupt any in-flight animation — the new tween starts from wherever things currently are, never from the old target.
    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }

    const startRotations = new Map(currentRotationsRef.current);
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / ROTATION_DURATION_MS, 1);
      const eased = easeInOutCubic(t);

      const next = new Map<string, number>();
      targetRotationByAttributionId.forEach((target, id) => {
        const start = startRotations.get(id) ?? target;
        next.set(id, start + (target - start) * eased);
      });

      currentRotationsRef.current = next;
      setInterpolatedRotations(next);

      if (t < 1) {
        rafId.current = requestAnimationFrame(tick);
      } else {
        rafId.current = null;
      }
    };

    rafId.current = requestAnimationFrame(tick);

    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }
    };
  }, [targetRotationByAttributionId]);

  // The entrance (legendAppear.css) goes from the outside of the picture to its centre: the
  // connections first, then the attributions in catalogue order, top to bottom, each its name,
  // then its line, then its circles. They are closer together the more there are, so that the
  // whole takes about as long for any work.
  const attributionGap = Math.min(2, 8 / attributions.length);
  const attributionStep = (index: number) => 3 + index * attributionGap;
  const connectionsStep = 1;

  //
  // render-only helpers
  //
  const curvePath = (idA: string, idB: string): string | null => {
    const rotA = interpolatedRotations.get(idA);
    const rotB = interpolatedRotations.get(idB);
    const widthA = labelsGeometry[idA]?.textWidth;
    const widthB = labelsGeometry[idB]?.textWidth;
    if (
      rotA === undefined ||
      rotB === undefined ||
      widthA === undefined ||
      widthB === undefined
    )
      return null;
    const a = labelEndPoint(rotA, widthA);
    const b = labelEndPoint(rotB, widthB);
    return `M ${a.x},${a.y} C ${outerX},${a.y} ${outerX},${b.y} ${b.x},${b.y}`;
  };

  //
  // render return
  //
  return (
    <div className="debate-vis-cnt">
      <VisLegend keys={[...legendKeys]} />
      {/* Avoid rendering if width is not available yet */}
      <svg
        className="debate-vis"
        viewBox={`${-leftMargin} 0 ${VIEW_W + leftMargin} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <BackgroundArcs />

        {/* The attributions and the links between them sit in a wrapper that can wobble about the
            centre of the picture (see .vis-nudge in work.css); the inner translate puts their
            own coordinates back. */}
        <g transform={center}>
          <g
            className="vis-nudge"
            data-nudge={nudge === 0 ? undefined : nudge % 2 ? "a" : "b"}
          >
            <g transform={`translate(${-centerX}, ${-centerY})`}>
              {/* rendered in a STABLE order (attributions, never reordered) so React
            never has to move these DOM nodes around, only their rotation prop
            changes, which is what makes the animation reliable */}
              {attributions.map((attr, index) => {
                const slotIndex =
                  slotIndexByAttributionId.get(attr.attribution_id) ?? 0;
                const total = highlightedAttributions.length;
                return (
                  <AttributionsGroup
                    key={attr.attribution_id}
                    step={attributionStep(index)}
                    attr={attr}
                    rotation={
                      interpolatedRotations.get(attr.attribution_id) ??
                      targetRotationByAttributionId.get(attr.attribution_id) ??
                      0
                    }
                    labelsRef={labelsRef}
                    highlightMembers={highlightMembers}
                    tooltipPosition={
                      slotIndex + 1 <= total / 2 ? "bottom" : "top"
                    }
                  />
                );
              })}

              {linkSpecs.map((s, i) => {
                const d = curvePath(s.a, s.b);
                return (
                  d && (
                    <Fragment key={`${s.className}-${s.a}-${s.b}`}>
                      {/* uncovers the curve as it draws itself: its non-scaling stroke
                          doesn't go with drawing it by its own dash */}
                      <mask
                        id={`connection-reveal-${i}`}
                        maskUnits="userSpaceOnUse"
                        x={-5000}
                        y={-5000}
                        width={10000}
                        height={10000}
                      >
                        <path
                          className="legend-arrow legend-arrow-forward"
                          style={legendStep(connectionsStep)}
                          pathLength={1}
                          d={d}
                          fill="none"
                          stroke="white"
                          strokeWidth={20}
                        />
                      </mask>
                    <path
                      mask={`url(#connection-reveal-${i})`}
                      className={s.className}
                      transform={center}
                      d={d}
                      stroke={s.stroke}
                      strokeWidth={s.strokeWidth}
                      fill="none"
                      opacity={
                        s.a === highlightedId || s.b === highlightedId ? 1 : 0.3
                      }
                      vectorEffect="non-scaling-stroke"
                    />
                    </Fragment>
                  )
                );
              })}
            </g>
          </g>
        </g>

        <ArrowMarkerDef />
        <AxisLegend
          open={info !== null}
          onToggle={(anchor) => toggleInfo("authoritativeness", anchor)}
        />
      </svg>
      <div className="debate-vis-ordering-row">
        <button
          type="button"
          className="ordering-info-trigger"
          aria-label="How the attributions are ordered"
          aria-expanded={info !== null}
          onClick={(event) =>
            toggleInfo("catalogue", event.currentTarget.getBoundingClientRect())
          }
        >
          {info ? "×" : "?"}
        </button>
        <div className="debate-vis-ordering-switch">
          <Switch
            currentState={activeOrdering}
            setNewState={changeOrdering}
            options={[
              { value: "standard", label: "Catalogue order" },
              {
                value: "authoritativeness",
                label: "By source authoritativeness",
              },
            ]}
          />
        </div>
      </div>
      {/* for this work the two orderings are the same: what the switch did, and didn't, is said */}
      <p className="ordering-same-note" role="status">
        {sameNote && "Same order for this work"}
      </p>
      {info && (
        <RankingTooltip
          tab={info.tab}
          setTab={(tab) => setInfo((prev) => prev && { ...prev, tab })}
          x={info.x}
          onClose={() => setInfo(null)}
        />
      )}
    </div>
  );
}
