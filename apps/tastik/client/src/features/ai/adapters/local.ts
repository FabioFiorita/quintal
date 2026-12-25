import {
  createDraftedListSchema,
  itemFromDraft,
  itemPreviewSchema,
  listAnswerSchema,
  listDetailSchema,
  listMessageSchema,
  listReplyFrom,
  listReplySchema,
  itemsToOrganize,
  organizeAnswerSchema,
  organizedItems,
  organizedItemsSchema,
  organizeItemsSchema,
  organizeParts,
  previewDrafts,
  smartAddAnswerSchema,
  smartAddResultSchema,
  smartAddSchema,
  type SmartAdd,
} from "@tastik/contracts";
import {
  addItems,
  createListWithItems,
  ensureRoomForList,
  existingListFrom,
  getList,
  listWithRoomForItems,
  tagIdNamed,
  type ListsContext,
} from "@tastik/server/domain";
import type { z } from "zod";
import type { TastikClient } from "../../../client.ts";
import { generateAll } from "../../lists/adapters/local-ai.ts";
import { TastikApiError } from "../../../product.ts";
import { checked, parse } from "../../lists/adapters/local-answers.ts";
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
  "previewItems" | "smartAddItems" | "organizeItems" | "chatList" | "createDraftedList"
> {
  function answersFrom<Output>(
    { accountId }: ListsContext,
    schema: z.ZodType<Output>,
    requests: number,
  ) {
    const usage = { accountId, today: now(), monthlyLimit: limits.aiRequestsPerMonth };
    return generateAll(ai, usage, schema, requests);
  }

  function answerFrom<Output>(context: ListsContext, schema: z.ZodType<Output>) {
    return answersFrom(context, schema, 1)[0];
  }

  async function propose(context: ListsContext, listId: string, input: SmartAdd) {
    subscription.requireSubscription();
    const { list, tags } = await listWithRoomForItems(context, listId, input.tagId);
    const answer = answerFrom(context, smartAddAnswerSchema);
    return previewDrafts(list.kind, input, answer?.items, tagIdNamed(tags));
  }

  return {
    async previewItems(listId, input) {
      const asked = parse(smartAddSchema, input);
      return change("previewItems", listId, "paid", async (context) =>
        checked(itemPreviewSchema, await propose(context, listId, asked)),
      );
    },
    async smartAddItems(listId, input) {
      const asked = parse(smartAddSchema, input);
      return change("smartAddItems", listId, "paid", async (context) => {
        const preview = await propose(context, listId, asked);
        const items = await addItems(context, listId, preview.items);
        return checked(smartAddResultSchema, { ...preview, items });
      });
    },
    async organizeItems(listId, input) {
      const chosen = parse(organizeItemsSchema, input);
      return change("organizeItems", listId, "paid", async (context) => {
        subscription.requireSubscription();
        const list = await getList(context, listId);
        const parts = organizeParts(itemsToOrganize(list, chosen));
        const answers =
          parts.length === 0 ? [] : answersFrom(context, organizeAnswerSchema, parts.length);
        if (parts.length > 0 && answers.every((answer) => answer === undefined)) {
          throw new TastikApiError(503, { error: "ai_failed" });
        }
        return checked(organizedItemsSchema, organizedItems(parts, answers, tagIdNamed(list.tags)));
      });
    },
    async chatList(input) {
      parse(listMessageSchema, input);
      return answerSubscribed("chatList", async (context) => {
        await ensureRoomForList(context);
        const answer = answerFrom(context, listAnswerSchema);
        if (answer === undefined) throw new TastikApiError(503, { error: "ai_failed" });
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
