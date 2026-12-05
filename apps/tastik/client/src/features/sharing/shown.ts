import type { Item, List, ListDetail } from "@tastik/contracts";

export function addedByName(list: ListDetail, item: Item, me: string | undefined) {
  if (!list.shared || item.addedBy === null || item.addedBy === me) return undefined;
  const member = list.members.find((entry) => entry.id === item.addedBy);
  return member ? member.name || member.email : undefined;
}

export const listViews = ["all", "withMe", "byMe"] as const;

export type ListView = (typeof listViews)[number];

export function listsInView(lists: readonly List[], view: ListView) {
  const shown = lists.some((list) => list.shared) ? view : "all";
  return {
    shown,
    lists: lists.filter((list) => {
      if (shown === "withMe") return list.role === "editor";
      if (shown === "byMe") return list.role === "owner" && list.shared;
      return true;
    }),
  };
}
