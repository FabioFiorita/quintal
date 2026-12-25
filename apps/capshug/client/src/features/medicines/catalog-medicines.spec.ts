import { QueryClient, skipToken } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { createLocalCapshugClient } from "./adapters/local.ts";
import { catalogMedicinesQueryOptions } from "./catalog-medicines.ts";

test("the same search never reuses a different country's suggestions", async () => {
  const client = createLocalCapshugClient({ newId: () => crypto.randomUUID() });
  const cache = new QueryClient();
  const search = (region: string) =>
    cache.query(catalogMedicinesQueryOptions(client, "tyle", region));
  expect((await search("BR")).medicines).toMatchObject([{ activeIngredient: "paracetamol" }]);
  expect((await search("US")).medicines).toMatchObject([{ activeIngredient: "acetaminophen" }]);
  expect(catalogMedicinesQueryOptions(client, "tyle", "CA").queryFn).toBe(skipToken);
});
