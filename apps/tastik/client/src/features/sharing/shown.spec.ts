import type { Item, List, ListDetail } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { addedByName, listsInView } from "./shown.ts";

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

describe("who added an item", () => {
  const detail = (shared: boolean) =>
    ({
      shared,
      members: [
        { id: "ana", name: "Ana", email: "ana@example.com", role: "owner" },
        { id: "bea", name: "", email: "bea@example.com", role: "editor" },
      ],
    }) as unknown as ListDetail;
  const item = (addedBy: string | null) => ({ addedBy }) as unknown as Item;

  test("names someone else on a shared list, by email until they give a name", () => {
    expect(addedByName(detail(true), item("bea"), "ana")).toBe("bea@example.com");
    expect(addedByName(detail(true), item("ana"), "bea")).toBe("Ana");
  });

  test("says nothing for your own items, unshared lists or people who left", () => {
    expect(addedByName(detail(true), item("ana"), "ana")).toBeUndefined();
    expect(addedByName(detail(false), item("bea"), "ana")).toBeUndefined();
    expect(addedByName(detail(true), item("cleo"), "ana")).toBeUndefined();
    expect(addedByName(detail(true), item(null), "ana")).toBeUndefined();
  });
});
