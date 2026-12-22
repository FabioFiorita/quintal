import type { BatchItem } from "drizzle-orm/batch";
import type { DrizzleD1Database } from "drizzle-orm/d1";

export const boundParametersPerQuery = 100;

export function chunks<Item>(items: Item[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

export async function runBatch(
  db: Pick<DrizzleD1Database, "batch">,
  statements: BatchItem<"sqlite">[],
) {
  const [first, ...rest] = statements;
  return first ? db.batch([first, ...rest]) : [];
}
