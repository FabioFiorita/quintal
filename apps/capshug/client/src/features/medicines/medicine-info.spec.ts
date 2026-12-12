import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { createLocalCapshugClient } from "./adapters/local.ts";
import { asNeeded, saoPaulo, start } from "./adapters/testing.ts";
import { medicineInfoKey } from "./keys.ts";
import { medicineInfoQueryOptions } from "./medicine-info.ts";
import { updateMedicineMutationOptions } from "./update-medicine.ts";

function localClient() {
  return createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    now: () => start,
    timeZone: () => saoPaulo,
  });
}

async function losartana(client: ReturnType<typeof localClient>) {
  client.ai.answer({
    medicines: [
      {
        name: "Losartana Potássica",
        strength: "50 mg",
        form: "pill",
        unit: "count",
        amount: 1,
        times: [],
        everyHours: null,
        courseDays: null,
        boxSize: null,
        notes: null,
      },
    ],
  });
  const [draft] = (await client.draftMedicines({ text: "Losartana Potássica 50 mg" })).drafts;
  return client.createMedicine({
    id: client.newId(),
    name: draft!.name!,
    activeIngredient: draft!.activeIngredient,
    catalogCode: draft!.catalogCode,
    form: "pill",
    schedules: [asNeeded(client.newId())],
  });
}

test("editing a medicine refreshes its cached leaflet link", async () => {
  const client = localClient();
  const queryClient = new QueryClient();
  const made = await losartana(client);
  const leaflet = async () =>
    (await queryClient.fetchQuery(medicineInfoQueryOptions(client, made.id))).leafletUrl;
  expect(await leaflet()).toMatch(/^https:\/\/consultas\.anvisa\.gov\.br\//);

  const run = <Data, Variables, Context>(
    options: MutationOptions<Data, Error, Variables, Context>,
    variables: Variables,
  ) => queryClient.getMutationCache().build(queryClient, options).execute(variables);
  await run(updateMedicineMutationOptions(client), {
    medicineId: made.id,
    changes: { version: made.version, catalogCode: null },
  });
  expect(queryClient.getQueryState(medicineInfoKey(made.id))?.isInvalidated).toBe(true);
  expect(await leaflet()).toBeNull();
});

test("the in-memory client drafts without a match and shows no link while the catalog is down", async () => {
  const client = localClient();
  const made = await losartana(client);
  client.catalog.unreachable = true;
  expect((await client.medicineInfo(made.id)).leafletUrl).toBeNull();
  const unmatched = await losartana(client);
  expect(unmatched).toMatchObject({ activeIngredient: null, catalogCode: null });
});
