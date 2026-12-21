// A card that is not there yet, in the layout of the real one: the frame of an image preview for
// an artwork, and bars where the text will go. The cards pulse out of step with each other
// (--i, see .card-skeleton in shared.css), so some are on while others are off, like the frames
// of the image previews that are still loading. Each bar sits in a line of the real card's size
// (the same classes as the text it stands for), so the card keeps its size when the real one
// replaces it.
const WIDTHS = {
  artist: [
    ["60%", "38%", "75%", "55%"],
    ["45%", "42%", "0%", "65%"],
    ["70%", "35%", "60%", "50%"],
  ],
  work: [
    ["75%", "40%"],
    ["55%", "45%"],
    ["85%", "35%"],
  ],
};

const ROW_WIDTHS = [
  ["45%", "55%", "40%"],
  ["60%", "35%", "50%"],
  ["50%", "45%", "65%"],
  ["35%", "60%", "45%"],
];

function Bar({ width, className }: { width: string; className: string }) {
  if (width === "0%") return null;
  return (
    <p className={className}>
      <span className="card-skeleton-bar" style={{ width }} />
    </p>
  );
}

export default function CardSkeleton({
  kind,
  index,
}: {
  kind: "artist" | "work";
  index: number; // its place in the list, which decides when it pulses
}) {
  const widths = WIDTHS[kind][index % WIDTHS[kind].length];

  return (
    <div
      className="work-card card-skeleton"
      style={{ "--i": index } as React.CSSProperties}
      aria-hidden="true"
    >
      <div className="work-card-upper">
        {kind === "work" && (
          <div className="work-card-img-container card-skeleton-image" />
        )}
        <div className="work-card-info">
          <div className="work-card-description">
            <Bar width={widths[0]} className="card-skeleton-title" />
            <Bar width={widths[1]} className="work-card-dating" />
            {kind === "artist" && (
              <>
                <Bar width={widths[2]} className="work-card-alt-names" />
                <Bar width={widths[3]} className="work-card-context" />
              </>
            )}
          </div>
          <div className="work-card-attributions">
            <Bar width="100%" className="card-skeleton-count" />
          </div>
        </div>
      </div>
      {kind === "work" && (
        // the table of attributions under an artwork's card, a few rows of it
        <div className="card-skeleton-rows">
          {ROW_WIDTHS.map((width, i) => (
            <span
              key={i}
              className="card-skeleton-bar"
              style={{ width: width[index % width.length] }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// the placeholders of a list that is still on its way
export const SKELETON_COUNT = 8;
