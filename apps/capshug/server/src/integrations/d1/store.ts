import type { BatchItem } from "drizzle-orm/batch";
import type { DrizzleD1Database } from "drizzle-orm/d1";

export const boundParametersPerQuery = 100;

export async function runBatch(
  db: Pick<DrizzleD1Database, "batch">,
  statements: BatchItem<"sqlite">[],
) {
  const [first, ...rest] = statements;
  return first ? db.batch([first, ...rest]) : [];
}
