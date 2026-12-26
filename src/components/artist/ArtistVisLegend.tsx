import {
  TIER_I,
  TIER_II,
  TIER_III,
  TIER_IV,
  VIS_CX,
  VIS_CY,
} from "@/utils/constants.ts";
import { showPositionExplanation } from "@/utils/positionExplanation";
import { halvesLabelStep, legendStep } from "@/utils/legendAppear";
import { curvedArrow } from "@/utils/curvedArrow";

const legendOffset = 4;
/* const bracketX = legendOffset * 4; */
const lineX = legendOffset * 6;
const labelX = legendOffset * 9;

const legendLabelPropsRight = {
  fill: "var(--color-text-muted)",
  fontSize: "var(--text-sm)",
  textAnchor: "start" as const,
};

const legendLabelPropsLeft = {
  fill: "var(--color-text-muted)",
  fontSize: "var(--text-sm)",
  textAnchor: "end" as const,
};

// the "?" that leads to the explanation of the circles' position in the legend panel
function PositionInfoTrigger({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g
      className="tier-info-trigger"
      role="button"
      tabIndex={0}
      aria-label="How the position of the circles is read"
      onClick={showPositionExplanation}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          showPositionExplanation();
        }
      }}
    >
      <circle
        cx={cx}
        cy={cy}
        r={12}
        fill="var(--color-bg)"
        stroke="var(--color-text)"
        strokeWidth={1.5}
      />
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--color-text)"
        fontSize="var(--text-sm)"
      >
        ?
      </text>
    </g>
  );
}

export default function ArtistVisLegend({
  nucleusRadius,
  nucleusOnly,
  outerRingRadius,
}: {
  nucleusRadius: number;
  // anonymous artists: no tier relationship arrow, and the documentation/interpretation
  // labels sit beside the nucleus (or its outer ring), not beside the fourth tier
  nucleusOnly: boolean;
  outerRingRadius: number | null;
}) {
  // the labels sit just left of whatever is the widest thing drawn
  const leftEdge = nucleusOnly ? (outerRingRadius ?? nucleusRadius) : TIER_IV;

  // the two arrows from the documentation/interpretation labels into their half of the vis,
  // each the other's mirror image across the dashed line (side: -1 above, 1 below)
  const halfArrows = [-1, 1].map((side) => ({
    side,
    ...curvedArrow(
      { x: -leftEdge - 24, y: side * 62 },
      { x: -leftEdge - 8, y: side * 135 },
      side * 0.075,
      7,
    ),
  }));
  const labelStep = halvesLabelStep(nucleusOnly);

  return (
    <g transform={`translate(${VIS_CX}, ${VIS_CY})`}>
      {!nucleusOnly && (
        <>
          {/* Arrow line, drawn from the nucleus outwards (artist.css); its two heads are paths
              of their own, shaped as the arrow marker, to show as the line gets to them */}
          <line
            className="legend-arrow"
            style={legendStep(5)}
            pathLength={1}
            x1={lineX}
            y1={-TIER_IV + legendOffset}
            x2={lineX}
            y2={-(TIER_I + legendOffset)}
            stroke="var(--color-text-muted)"
            strokeWidth={1.5}
          />
          <path
            className="legend-appear"
            style={legendStep(5)}
            d={`M ${lineX - 5} ${-(TIER_I + legendOffset) - 5} l 5 5 l 5 -5`}
            fill="none"
            stroke="var(--color-text-muted)"
            strokeWidth={1.25}
          />
          <path
            className="legend-appear"
            style={legendStep(11)}
            d={`M ${lineX - 5} ${-TIER_IV + legendOffset + 5} l 5 -5 l 5 5`}
            fill="none"
            stroke="var(--color-text-muted)"
            strokeWidth={1.25}
          />
          <text
            className="legend-appear"
            style={legendStep(6)}
            x={labelX}
            y={-(TIER_I + TIER_II) / 2 + legendOffset * 2}
            {...legendLabelPropsRight}
            dominantBaseline="auto"
          >
            More direct relationship with the artist
          </text>
          <text
            className="legend-appear"
            style={legendStep(10)}
            x={labelX}
            y={-(TIER_III + TIER_IV) / 2 - legendOffset * 2}
            {...legendLabelPropsRight}
            dominantBaseline="mathematical"
          >
            Less direct relationship with the artist
          </text>
          {/* the "?" at the middle of the arrow: leads to the explanation in the legend panel */}
          <g className="legend-appear" style={legendStep(8)}>
            <PositionInfoTrigger
              cx={lineX + 24}
              cy={-(TIER_I + TIER_IV) / 2}
            />
          </g>
        </>
      )}
      {/* anonymous artists: the "?" sits on the dashed line above the nucleus, halfway between
          the nucleus and the outer ring (at the nucleus' edge when there is no ring) */}
      {nucleusOnly && (
        <g className="legend-appear" style={legendStep(2)}>
          <PositionInfoTrigger
            cx={legendOffset * 4 + 12}
            cy={-(nucleusRadius + (outerRingRadius ?? nucleusRadius)) / 2}
          />
        </g>
      )}
      {/* Bracketed line */}
      {/*       <path
        d={`M ${bracketX} ${TIER_II} L ${lineX} ${TIER_II} L ${lineX} ${TIER_IV} L ${bracketX} ${TIER_IV} M ${bracketX} ${TIER_III} L ${lineX} ${TIER_III}`}
        stroke="var(--color-text-muted)"
        strokeLinecap="square"
        fill="none"
      />
      <text
        x={labelX}
        y={TIER_III}
        {...legendLabelPropsRight}
        dominantBaseline="middle"
      >
        Attributions to anonyms
      </text> */}
      {/* Space division */}

      <text
        className="legend-appear"
        x={-leftEdge - legendOffset * 4}
        y={-legendOffset * 8}
        {...legendLabelPropsLeft}
        dominantBaseline="auto"
        style={legendStep(labelStep, { fontStyle: "italic" })}
      >
        <tspan>Attributions based</tspan>
        <tspan x={-leftEdge - legendOffset * 4} dy={legendOffset * 4}>
          on documentation
        </tspan>
      </text>
      <text
        className="legend-appear"
        x={-leftEdge - legendOffset * 4}
        y={legendOffset * 4}
        {...legendLabelPropsLeft}
        dominantBaseline="mathematical"
        style={legendStep(labelStep, { fontStyle: "italic" })}
      >
        <tspan>Attributions based</tspan>
        <tspan x={-leftEdge - legendOffset * 4} dy={legendOffset * 4}>
          on interpretation
        </tspan>
      </text>
      {halfArrows.map(({ side, line, head }) => (
        <g
          key={side}
          fill="none"
          stroke="var(--color-text-muted)"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            className="legend-arrow legend-arrow-forward"
            style={legendStep(labelStep + 1)}
            pathLength={1}
            d={line}
          />
          <path
            className="legend-appear"
            style={legendStep(labelStep + 7)}
            d={head}
          />
        </g>
      ))}
    </g>
  );
}
