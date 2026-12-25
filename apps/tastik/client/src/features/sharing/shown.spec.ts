import type { List } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { listsInView } from "./shown.ts";

const list = (name: string, role: List["role"], shared: boolean): List => ({
  id: name,
  name,
  kind: "simple",
  icon: "list",
  color: "stone",
  hideCheckboxes: false,
  showTotal: false,
  role,
  shared,
  itemCount: 0,
  doneCount: 0,
  createdAt: "2026-12-04T00:00:00.000Z",
  updatedAt: "2026-12-04T00:00:00.000Z",
});

describe("which lists a view shows", () => {
  const own = list("Chores", "owner", false);
  const sharedByMe = list("Groceries", "owner", true);
  const sharedWithMe = list("Trip", "editor", true);
  const lists = [own, sharedByMe, sharedWithMe];

  test("splits lists shared with you from lists you share", () => {
    expect(listsInView(lists, "withMe").lists).toEqual([sharedWithMe]);
    expect(listsInView(lists, "byMe").lists).toEqual([sharedByMe]);
    expect(listsInView(lists, "all").lists).toEqual(lists);
  });

  test("shows every list when none is shared, whatever view was picked", () => {
    expect(listsInView([own], "withMe")).toEqual({ shown: "all", lists: [own] });
  });
});
