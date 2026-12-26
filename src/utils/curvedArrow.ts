const HEAD_ANGLE = 0.7; // radians either side of the arrow's direction

// A curved arrow from `tail` to `tip`: a quadratic curve whose control point is the midpoint
// pushed sideways (`bend` is a fraction of the length: positive turns it one way, negative the
// other), and an arrowhead of two short strokes back from the tip along the curve's end
// direction. The head is drawn apart from the line (not as a marker, which would show before
// the line gets there) so it can appear at the end of the drawing.
export function curvedArrow(
  tail: { x: number; y: number },
  tip: { x: number; y: number },
  bend: number,
  headLength: number,
): { line: string; head: string } {
  const length = Math.hypot(tip.x - tail.x, tip.y - tail.y);
  const control = {
    x: (tail.x + tip.x) / 2 - ((tip.y - tail.y) / length) * bend * length,
    y: (tail.y + tip.y) / 2 + ((tip.x - tail.x) / length) * bend * length,
  };
  const endLength = Math.hypot(tip.x - control.x, tip.y - control.y);
  const back = {
    x: (control.x - tip.x) / endLength,
    y: (control.y - tip.y) / endLength,
  };
  const headPoint = (angle: number) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return `${tip.x + headLength * (back.x * cos - back.y * sin)} ${tip.y + headLength * (back.x * sin + back.y * cos)}`;
  };
  return {
    line: `M ${tail.x} ${tail.y} Q ${control.x} ${control.y} ${tip.x} ${tip.y}`,
    head: `M ${headPoint(HEAD_ANGLE)} L ${tip.x} ${tip.y} L ${headPoint(-HEAD_ANGLE)}`,
  };
}
