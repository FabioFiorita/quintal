import { describe, expect, it } from "vitest";
import { translator } from "@tastik/i18n";
import { examples as seeds } from "./examples.ts";
import { check, openList, progress } from "./list.ts";

const examples = seeds(translator("en"));

describe("the lists people can try", () => {
  it("counts a ticked item as done and leaves the others", () => {
    const list = openList("simple", examples.groceries);
    const before = progress(list);
    const target = list.items.find((entry) => entry.kind === "simple" && !entry.done);
    if (target === undefined) throw new Error("The example needs an unticked item.");
    expect(progress(check(list, target.id, true))).toEqual({
      done: before.done + 1,
      total: before.total,
    });
  });
});
