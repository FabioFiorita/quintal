import { forgetAccountChanges } from "@quintal/api/client";
import { memoryStorage } from "@quintal/api/client/local";
import { aiChoices, askBeforeAi } from "@quintal/ai/client";
import { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { testTastik } from "../../testing.ts";
import { listQueryOptions } from "./list.ts";
import { smartAddMutationOptions } from "./smart-add.ts";

test("an AI answer that arrives after signing out stays out of the cache", async () => {
  const client = await testTastik({ lists: [{ name: "Groceries", kind: "simple" }] });
  const queryClient = new QueryClient();
  const [list] = await client.listLists();
  const detail = listQueryOptions(client, list!.id);
  await queryClient.query(detail);
  const before = queryClient.getQueryData(detail.queryKey);
  await client.ai.answer({
    items: [{ name: "Coffee", kind: null, count: null, amount: null, stage: null }],
  });
  const release = client.holdNext("smartAddItems");
  const permission = await askBeforeAi(aiChoices(memoryStorage())("ana"), async () => true);
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, smartAddMutationOptions(client));
  const adding = mutation.execute({ listId: list!.id, note: "coffee", permission: permission! });
  await expect.poll(() => mutation.state.status).toBe("pending");
  forgetAccountChanges(queryClient);
  release();
  await adding;
  expect(queryClient.getQueryData(detail.queryKey)).toEqual(before);
});
