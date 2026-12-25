import { limits } from "@tastik/contracts";
import { translator } from "@tastik/i18n";
import { expect, test } from "vitest";
import { copyName } from "./duplicate-list.ts";

test("a copy says it is one, however long the name is", () => {
  expect(copyName(translator("en"), "Trip")).toBe("Trip copy");
  const name = copyName(translator("pt-BR"), "a".repeat(limits.nameLength));
  expect(name).toHaveLength(limits.nameLength);
  expect(name.endsWith("a (cópia)")).toBe(true);
});
