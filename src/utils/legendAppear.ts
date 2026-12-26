import type { CSSProperties } from "react";
import "@/styles/legendAppear.css";

// The style of a part of a visualisation that appears in its turn when the page opens, the
// step-th one (see legendAppear.css)
export const legendStep = (step: number, style?: CSSProperties) =>
  ({ ...style, "--i": step }) as CSSProperties;

// The turn of the dashed line dividing the two halves; their labels and arrows follow it, a
// few steps later so that the line is (nearly) across by then
export const dividerStep = (nucleusOnly: boolean) => (nucleusOnly ? 3 : 11);
export const halvesLabelStep = (nucleusOnly: boolean) =>
  dividerStep(nucleusOnly) + 5;
