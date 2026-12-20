import { monthlyResetAt, usageMonth } from "@quintal/ai/contracts";
import {
  createStarterListSchema,
  describedListAnswerSchema,
  describeListSchema,
  itemFromDraft,
  itemPreviewSchema,
  listDetailSchema,
  previewDrafts,
  smartAddAnswerSchema,
  smartAddResultSchema,
  smartAddSchema,
  type CreateList,
  type ListKind,
  type NewItem,
  type SmartAdd,
} from "@tastik/contracts";
import type { z } from "zod";
import type { TastikClient } from "../../../client.ts";
import { TastikApiError } from "../../../errors.ts";
import { checked, fail, parse } from "./local-answers.ts";
import { addItems, kindIn } from "./local-items.ts";
import { addList, requireListRoom } from "./local-lists.ts";
import type { LocalSession } from "./local-session.ts";
import { detailOf, findList, sameName, type Person, type StoredList } from "./local-world.ts";

function generate<Output>(
  { world: { ai }, limits, now }: LocalSession,
  me: Person,
  schema: z.ZodType<Output>,
): Output | undefined {
  const today = now();
  const usage = `${me.id} ${usageMonth(today)}`;
  const used = ai.used.get(usage) ?? 0;
  if (used >= limits.aiRequestsPerMonth) {
    throw new TastikApiError(429, { error: "ai_limit_reached", resetsAt: monthlyResetAt(today) });
  }
  if (ai.unreachable || ai.answers.length === 0) return undefined;
  const answer = schema.safeParse(ai.answers.shift());
  if (!answer.success) return undefined;
  ai.used.set(usage, used + 1);
  return answer.data;
}

function proposedItems(session: LocalSession, me: Person, list: StoredList, input: SmartAdd) {
  session.subscription.requireSubscription();
  const { note } = parse(smartAddSchema, input);
  if (list.records.length >= session.limits.itemsPerList) fail(409, "item_limit_reached");
  const answer = generate(session, me, smartAddAnswerSchema);
  const preview = previewDrafts(
    list.kind,
    note,
    answer?.items,
    (name) => list.tags.find((tag) => sameName(tag.name, name))?.id,
  );
  return checked(itemPreviewSchema, preview);
}

function addFilledList(
  session: LocalSession,
  me: Person,
  input: CreateList,
  items: readonly NewItem[],
) {
  const { world } = session;
  addList(session, me, input);
  const { next } = addItems(session, me, findList(world, me, input.id), items);
  return checked(listDetailSchema, detailOf(world, me, next));
}

function fittedItems(kind: ListKind, items: readonly NewItem[]): NewItem[] {
  return items.map(({ kind: requested, ...item }) => {
    const { name: _name, ...fields } = item;
    return { ...item, kind: kindIn(kind, requested, fields) };
  });
}

export function localAi(
  session: LocalSession,
): Pick<TastikClient, "previewItems" | "smartAddItems" | "describeList" | "createStarterList"> {
  const { world, limits, beginSubscribed, changeList } = session;
  return {
    previewItems: (listId, input) =>
      changeList("previewItems", listId, "paid", (me, list) =>
        proposedItems(session, me, list, input),
      ),
    smartAddItems: (listId, input) =>
      changeList("smartAddItems", listId, "paid", (me, list) => {
        const preview = proposedItems(session, me, list, input);
        const { created } = addItems(session, me, list, preview.items);
        return checked(smartAddResultSchema, { ...preview, items: created });
      }),
    async describeList(input) {
      const me = await beginSubscribed("describeList");
      const { id } = parse(describeListSchema, input);
      const existing = world.lists.find((list) => list.id === id);
      if (existing) {
        if (existing.owner !== me.id) fail(409, "id_taken");
        return checked(listDetailSchema, detailOf(world, me, existing));
      }
      requireListRoom(session, me);
      const answer = generate(session, me, describedListAnswerSchema) ?? fail(503, "ai_failed");
      const { items, ...settings } = answer;
      return addFilledList(
        session,
        me,
        { id, ...settings },
        items.map((draft) => itemFromDraft(settings.kind, draft)),
      );
    },
    async createStarterList(input) {
      const me = await beginSubscribed("createStarterList");
      const { items, ...settings } = parse(createStarterListSchema, input);
      const made = world.starterLists.get(me.id);
      if (made !== undefined) {
        const first = world.lists.find((list) => list.id === made && list.owner === me.id);
        if (!first) fail(409, "starter_list_made");
        return checked(listDetailSchema, detailOf(world, me, first));
      }
      if (items.length > limits.itemsPerList) fail(409, "item_limit_reached");
      const detail = addFilledList(session, me, settings, fittedItems(settings.kind, items));
      world.starterLists.set(me.id, settings.id);
      return detail;
    },
  };
}
