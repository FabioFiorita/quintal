import { expect, it } from "vitest";
import { counts, translator } from "./index.ts";

it("says one item as one", () => {
  const english = counts(translator("en"), "en");
  const portuguese = counts(translator("pt-BR"), "pt-BR");
  expect([english("items", 1), english("items", 2)]).toEqual(["1 item", "2 items"]);
  expect([portuguese("items", 1), portuguese("items", 2)]).toEqual(["1 item", "2 itens"]);
});
