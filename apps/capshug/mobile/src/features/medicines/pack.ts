import { blisterRows, boxesOf, mostBubbles, type Medicine } from "@capshug/contracts";

export type Pack =
  | {
      readonly kind: "bubbles";
      readonly full: number;
      readonly popped: number;
      readonly rows: readonly (readonly number[])[];
      readonly extraBoxes: number;
    }
  | { readonly kind: "level"; readonly fraction: number; readonly extraBoxes: number }
  | { readonly kind: "uncounted" };

export function packOf({
  stock,
  boxSize,
  unit,
}: Pick<Medicine, "stock" | "boxSize" | "unit">): Pack {
  if (stock === null) return { kind: "uncounted" };
  const { box, open, extraBoxes } = boxesOf(stock, boxSize);
  const bubbles = Math.ceil(box);
  if (unit !== "count" || bubbles === 0 || bubbles > mostBubbles) {
    return { kind: "level", fraction: box === 0 ? 0 : open / box, extraBoxes };
  }
  const full = Math.ceil(open);
  return { kind: "bubbles", full, popped: bubbles - full, rows: blisterRows(bubbles), extraBoxes };
}
