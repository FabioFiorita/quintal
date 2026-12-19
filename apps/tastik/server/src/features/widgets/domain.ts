import type { RecentList } from "../lists/domain.ts";

export interface WidgetLists {
  accountId: string;
  recentLists(): Promise<RecentList[]>;
  /** The server confirmed this account's plan ended. */
  planEnded(accountId: string): Promise<boolean>;
  /** The lists the account still changes without a plan. */
  freeLists(): Promise<readonly string[]>;
}

export async function readWidgetLists({
  accountId,
  recentLists,
  planEnded,
  freeLists,
}: WidgetLists): Promise<(RecentList & { readOnly: boolean })[]> {
  const recent = await recentLists();
  const owners = [...new Set(recent.map(({ ownerId }) => ownerId))];
  const ended = new Set(
    (await Promise.all(owners.map(async (id) => ((await planEnded(id)) ? id : [])))).flat(),
  );
  const free = new Set(ended.has(accountId) ? await freeLists() : []);
  return recent.map((entry) => ({
    ...entry,
    readOnly: ended.has(entry.ownerId) && !free.has(entry.list.id),
  }));
}
