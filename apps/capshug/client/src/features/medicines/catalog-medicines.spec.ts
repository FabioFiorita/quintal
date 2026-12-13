import { QueryClient, skipToken } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { CapshugApiError } from "../../errors.ts";
import { createLocalCapshugClient } from "./adapters/local.ts";
import { catalogMedicinesQueryOptions } from "./catalog-medicines.ts";

test("an empty name asks the catalog nothing, and a typed name is asked once without its outer spaces", async () => {
  const client = createLocalCapshugClient({ newId: () => crypto.randomUUID() });
  const queryClient = new QueryClient();
  const asked: string[] = [];
  const counting = {
    ...client,
    catalogMedicines: (name: string, signal?: AbortSignal) => {
      asked.push(name);
      return client.catalogMedicines(name, signal);
    },
  };

  expect(catalogMedicinesQueryOptions(counting, "   ").queryFn).toBe(skipToken);
  const found = await queryClient.fetchQuery(catalogMedicinesQueryOptions(counting, "Omep"));
  expect(found.medicines.map(({ name }) => name)).toEqual(["Omeprazol"]);
  expect(await queryClient.fetchQuery(catalogMedicinesQueryOptions(counting, " Omep "))).toBe(
    found,
  );
  expect(asked).toEqual(["Omep"]);
});

test("a connection over the search limit gets no suggestions, so the name can still be typed", async () => {
  const client = createLocalCapshugClient({ newId: () => crypto.randomUUID() });
  const queryClient = new QueryClient();
  client.failNext("catalogMedicines", new CapshugApiError(429, { error: "too_many_searches" }));
  expect(await queryClient.fetchQuery(catalogMedicinesQueryOptions(client, "Omep"))).toEqual({
    medicines: [],
  });
});

test("the same search never reuses a different country's suggestions", async () => {
  const client = createLocalCapshugClient({ newId: () => crypto.randomUUID() });
  const cache = new QueryClient();
  const search = (region: string) =>
    cache.fetchQuery(catalogMedicinesQueryOptions(client, "tyle", region));
  expect((await search("BR")).medicines).toMatchObject([{ activeIngredient: "paracetamol" }]);
  expect((await search("US")).medicines).toMatchObject([{ activeIngredient: "acetaminophen" }]);
  expect(catalogMedicinesQueryOptions(client, "tyle", "CA").queryFn).toBe(skipToken);
});
