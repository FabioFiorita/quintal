import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { undoDosesMutationOptions } from "../doses/undo-doses.ts";
import { deleteDosesMutationOptions } from "../history/delete-doses.ts";
import { editDoseMutationOptions } from "../history/edit-dose.ts";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { daily, saoPaulo, start } from "../medicines/adapters/testing.ts";
import { achievementsQueryOptions } from "./achievements.ts";
import { achievementsKey } from "./keys.ts";

test("taking, undoing, editing or deleting a dose refreshes the cached badges", async () => {
  const client = createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    now: () => start,
    timeZone: () => saoPaulo,
  });
  const queryClient = new QueryClient();
  const run = <Data, Variables, Context>(
    options: MutationOptions<Data, Error, Variables, Context>,
    variables: Variables,
  ) => queryClient.getMutationCache().build(queryClient, options).execute(variables);
  const invalidated = () => queryClient.getQueryState(achievementsKey)?.isInvalidated;
  const taken = async () =>
    (await queryClient.fetchQuery(achievementsQueryOptions(client))).progress.takenTotal.current;
  await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    schedules: [daily(client.newId(), ["08:00"])],
  });
  expect(await taken()).toBe(0);

  const [dose] = (await client.day("2026-12-04")).groups.flatMap(({ doses }) => doses);
  const [took] = (
    await run(takeDosesMutationOptions(client), {
      doses: [{ id: dose!.id, version: dose!.version }],
      takenAt: start,
    })
  ).doses;
  expect(invalidated()).toBe(true);
  expect(await taken()).toBe(1);

  const [undone] = (
    await run(undoDosesMutationOptions(client), {
      doses: [{ id: took!.id, version: took!.version }],
    })
  ).doses;
  expect(invalidated()).toBe(true);
  expect(await taken()).toBe(0);

  const [edited] = (
    await run(editDoseMutationOptions(client), {
      doseId: undone!.id,
      edit: { version: undone!.version, status: "taken", takenAt: start },
    })
  ).doses;
  expect(invalidated()).toBe(true);
  expect(await taken()).toBe(1);

  await run(deleteDosesMutationOptions(client), {
    doses: [{ id: edited!.id, version: edited!.version }],
  });
  expect(invalidated()).toBe(true);
  expect(await taken()).toBe(0);
});
