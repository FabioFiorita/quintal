import { expect, test } from "vitest";
import { menusIn } from "./mac-menu.ts";

const item = (name: string, ...items: object[]) => ({
  role: "menuitem",
  name,
  children: items.length > 0 ? [{ role: "menu", name, children: items }] : [],
});

test("the menus have every item of the app and nothing of the Apple menu, which names recent files", () => {
  const bar = {
    children: [
      item("Apple", item("Recent Items", item("invoice.pdf")), item("Shut Down…")),
      item("View", item("Back"), item(""), item("Zoom", item("Zoom In"))),
    ],
  };
  const names = menusIn(bar).map(({ name, items }) => [name, items.map((each) => each.name)]);
  expect(names).toEqual([["View", ["Back", "Zoom", "Zoom In"]]]);
});
