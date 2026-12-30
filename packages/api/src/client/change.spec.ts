import type { MutationScope } from "@tanstack/react-query";
import { expectTypeOf, test } from "vitest";
import { inNoLine, refreshesNothing, type Change } from "./change.ts";

type Rename = Change<string, string, unknown>;

const rename = { mutationFn: async (name: string) => name };
const line = { scope: { id: "names" } satisfies MutationScope };
const refreshes = { onSettled: () => undefined };

test("a change doesn't compile until it says its line and what it refreshes", () => {
  expectTypeOf({ ...rename, ...line, ...refreshes }).toExtend<Rename>();
  expectTypeOf({ ...rename, ...inNoLine, ...refreshesNothing }).toExtend<Rename>();
  expectTypeOf({ ...rename, ...line }).not.toExtend<Rename>();
  expectTypeOf({ ...rename, ...refreshes }).not.toExtend<Rename>();
});
