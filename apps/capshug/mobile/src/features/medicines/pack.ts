import type { Medicine } from "@capshug/contracts";

export const mostBubbles = 60;

export type Pack =
  | { readonly kind: "bubbles"; readonly full: number; readonly popped: number }
  | { readonly kind: "level"; readonly fraction: number }
  | { readonly kind: "uncounted" };

export function packOf({
  stock,
  packSize,
  unit,
}: Pick<Medicine, "stock" | "packSize" | "unit">): Pack {
  if (stock === null) return { kind: "uncounted" };
  const left = Math.max(stock, 0);
  const total = Math.max(packSize ?? 0, left);
  const bubbles = Math.ceil(total);
  if (unit !== "count" || bubbles === 0 || bubbles > mostBubbles) {
    return { kind: "level", fraction: total === 0 ? 0 : left / total };
  }
  const full = Math.ceil(left);
  return { kind: "bubbles", full, popped: bubbles - full };
}
