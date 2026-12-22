import {
  createDraftedListSchema,
  itemFromDraft,
  itemPreviewSchema,
  listAnswerSchema,
  listDetailSchema,
  listMessageSchema,
  listReplyFrom,
  listReplySchema,
  previewDrafts,
  smartAddAnswerSchema,
  smartAddResultSchema,
  smartAddSchema,
} from "@tastik/contracts";
import {
  addItems,
  createListWithItems,
  ensureRoomForList,
  existingListFrom,
  listWithRoomForItems,
  tagIdNamed,
  type ListsContext,
} from "@tastik/server/domain";
import type { z } from "zod";
import type { TastikClient } from "../../../client.ts";
import { generate } from "../../lists/adapters/local-ai.ts";
import { checked, fail, parse } from "../../lists/adapters/local-answers.ts";
import type { LocalSession } from "../../lists/adapters/local.ts";

export function localAi({
  world: { ai },
  limits,
  now,
  subscription,
  answerSubscribed,
  change,
}: LocalSession): Pick<
  TastikClient,
  "previewItems" | "smartAddItems" | "chatList" | "createDraftedList"
> {
  function answerFrom<Output>({ accountId }: ListsContext, schema: z.ZodType<Output>) {
    const usage = { accountId, today: now(), monthlyLimit: limits.aiRequestsPerMonth };
    return generate(ai, usage, schema);
  }

  async function propose(context: ListsContext, listId: string, note: string) {
    subscription.requireSubscription();
    const { list, tags } = await listWithRoomForItems(context, listId);
    const answer = answerFrom(context, smartAddAnswerSchema);
    return previewDrafts(list.kind, note, answer?.items, tagIdNamed(tags));
  }

  return {
    async previewItems(listId, input) {
      const { note } = parse(smartAddSchema, input);
      return change("previewItems", listId, "paid", async (context) =>
        checked(itemPreviewSchema, await propose(context, listId, note)),
      );
    },
    async smartAddItems(listId, input) {
      const { note } = parse(smartAddSchema, input);
      return change("smartAddItems", listId, "paid", async (context) => {
        const preview = await propose(context, listId, note);
        const items = await addItems(context, listId, preview.items);
        return checked(smartAddResultSchema, { ...preview, items });
      });
    },
    async chatList(input) {
      parse(listMessageSchema, input);
      return answerSubscribed("chatList", async (context) => {
        await ensureRoomForList(context);
        const answer = answerFrom(context, listAnswerSchema) ?? fail(503, "ai_failed");
        return checked(listReplySchema, listReplyFrom(answer));
      });
    },
    async createDraftedList(input) {
      const { items, ...list } = parse(createDraftedListSchema, input);
      return answerSubscribed("createDraftedList", async (context) => {
        const existing = await existingListFrom(context, list.id);
        if (existing) return checked(listDetailSchema, existing);
        const drafts = items.map((draft) => itemFromDraft(list.kind, draft));
        return checked(listDetailSchema, await createListWithItems(context, list, drafts));
      });
    },
  };
}
