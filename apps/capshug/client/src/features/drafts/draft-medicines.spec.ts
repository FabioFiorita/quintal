import { messageRead, read } from "@capshug/contracts/testing";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { saoPaulo, sequentialIds, start } from "../medicines/adapters/testing.ts";
import { draftMedicinesMutationOptions } from "./draft-medicines.ts";

test("the device region selects the US catalog when reading a medicine", async () => {
  const client = createLocalCapshugClient({
    now: () => start,
    newId: sequentialIds(),
    timeZone: () => saoPaulo,
  });
  client.ai.answer(messageRead([read({ name: "Tylenol", strength: "500 mg" })]));
  const mutation = new MutationObserver(
    new QueryClient(),
    draftMedicinesMutationOptions(client, "US"),
  );
  const { drafts } = await mutation.mutate({ text: "Tylenol 500 mg" });
  expect(drafts).toMatchObject([
    { catalogCode: "rxterms:1187315", activeIngredient: "acetaminophen" },
  ]);
});
