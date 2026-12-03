import type { MoveItem } from "@tastik/contracts";

export interface Placement {
  readonly itemId: string;
  readonly move: MoveItem;
}

function same(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

export function placement(
  stored: readonly string[],
  shown: readonly string[],
  next: readonly string[],
  ascending: boolean,
): Placement | undefined {
  const before = ascending ? shown : [...shown].reverse();
  const after = ascending ? next : [...next].reverse();
  const itemId = after.find(
    (key, index) =>
      before[index] !== key &&
      same(
        before.filter((entry) => entry !== key),
        after.filter((entry) => entry !== key),
      ),
  );
  if (itemId === undefined) return undefined;
  const index = after.indexOf(itemId);
  const following = after[index + 1];
  if (following !== undefined) return { itemId, move: { before: following } };
  const previous = after[index - 1];
  const rest = stored.filter((key) => key !== itemId);
  const successor = previous === undefined ? undefined : rest[rest.indexOf(previous) + 1];
  return { itemId, move: { before: successor ?? null } };
}
