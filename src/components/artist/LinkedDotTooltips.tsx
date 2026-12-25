import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "@/styles/work.css"; // .reason-tooltip
import "@/styles/overview.css"; // its muted .tooltip-sub text, as in the overview

type Box = { left: number; top: number; right: number; bottom: number };

export type LinkedDot = {
  key: string;
  rect: Box; // the circle, on screen
  text: ReactNode;
};

// The room the hovered circle's image preview may take (WorkThumbnail, .work-thumbnail):
// beside it, at most 300px a side
const PREVIEW_GAP = 12;
const PREVIEW_SIZE = 300;
const GAP = 6;

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

function previewBox(hovered: Box, onLeft: boolean): Box {
  const left = onLeft
    ? hovered.left - PREVIEW_GAP - PREVIEW_SIZE
    : hovered.right + PREVIEW_GAP;
  const top = (hovered.top + hovered.bottom) / 2 - PREVIEW_SIZE / 2;
  return { left, top, right: left + PREVIEW_SIZE, bottom: top + PREVIEW_SIZE };
}

// The preview goes on the circle's right, unless it would cover one of the work's other
// circles there and there is room on the left that covers none.
// eslint-disable-next-line react-refresh/only-export-components
export function previewGoesLeft(hovered: Box, dots: LinkedDot[]): boolean {
  const covers = (box: Box) => dots.some((d) => overlaps(box, d.rect));
  const left = previewBox(hovered, true);
  return covers(previewBox(hovered, false)) && left.left >= 0 && !covers(left);
}

// The tooltips of the other circles of the hovered circle's work. Each goes above, below, left
// or right of its circle, or further above or below it and off centre: the first of these that is on screen and clear of the image preview,
// of the circles themselves and of the tooltips already placed.
export default function LinkedDotTooltips({
  dots,
  hovered,
  previewOnLeft,
}: {
  dots: LinkedDot[];
  hovered: Box;
  previewOnLeft: boolean;
}) {
  const refs = useRef(new Map<string, HTMLDivElement>());

  useLayoutEffect(() => {
    const taken: Box[] = [
      hovered,
      previewBox(hovered, previewOnLeft),
      ...dots.map((d) => d.rect),
    ];

    // the room between the side panels, which cover what goes under them
    const area = document
      .querySelector(".artist-vis-container")
      ?.getBoundingClientRect() ?? {
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight,
    };

    for (const { key, rect } of dots) {
      const el = refs.current.get(key);
      if (!el) continue;
      const { offsetWidth: w, offsetHeight: h } = el;
      const cx = (rect.left + rect.right) / 2;
      const cy = (rect.top + rect.bottom) / 2;
      const at = (left: number, top: number): Box => ({
        left,
        top,
        right: left + w,
        bottom: top + h,
      });
      const candidates = [
        at(cx - w / 2, rect.top - GAP - h),
        at(cx - w / 2, rect.bottom + GAP),
        at(rect.left - GAP - w, cy - h / 2),
        at(rect.right + GAP, cy - h / 2),
        // the circles of a work can be close together: then further up or down, and
        // off centre
        ...[0, 1, 2, 3].flatMap((step) =>
          [
            rect.top - GAP - h - step * (h + GAP),
            rect.bottom + GAP + step * (h + GAP),
          ].flatMap((top) => [
            at(cx - w / 2, top),
            at(rect.left, top), // to the circle's right
            at(rect.right - w, top), // to its left
          ]),
        ),
      ];
      const box =
        candidates.find(
          (c) =>
            c.left >= area.left &&
            c.top >= area.top &&
            c.right <= area.right &&
            c.bottom <= area.bottom &&
            !taken.some((t) => overlaps(c, t)),
        ) ?? candidates[0];
      taken.push(box);
      el.style.left = `${box.left}px`;
      el.style.top = `${box.top}px`;
    }
  }, [dots, hovered, previewOnLeft]);

  return createPortal(
    dots.map((dot) => (
      <div
        key={dot.key}
        ref={(el) => {
          if (el) refs.current.set(dot.key, el);
          else refs.current.delete(dot.key);
        }}
        className="reason-tooltip linked-dot-tooltip"
      >
        <p className="tooltip-sub">{dot.text}</p>
      </div>
    )),
    document.body,
  );
}
