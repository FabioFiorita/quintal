import { z } from "zod";
import { itemValueSchemas, nameSchema } from "../lists/schemas.ts";
import type { Stage } from "../lists/stages.pure.ts";
import {
  itemSorts,
  limits,
  listColors,
  listIcons,
  listKinds,
  type ItemSort,
  type ListColor,
  type ListIcon,
  type ListKind,
} from "../lists/values.pure.ts";

const { toThousandths, step, notes, url, amount, stage, timestamp } = itemValueSchemas;

const v4Count = z
  .number()
  .overwrite(toThousandths)
  .min(-limits.count)
  .max(limits.count)
  .describe("v4 allowed negative counts; the import stores them as 0 and counts them.");

const v4ItemBase = {
  name: nameSchema,
  notes,
  url,
  tag: nameSchema
    .nullable()
    .describe("The name of one of the list's tags, ignoring case; any other name is dropped."),
  createdAt: timestamp,
  updatedAt: timestamp,
};

const v4ItemSchema = z.discriminatedUnion("kind", [
  z.object({ ...v4ItemBase, kind: z.literal("simple"), done: z.boolean() }),
  z.object({ ...v4ItemBase, kind: z.literal("stepper"), done: z.boolean(), count: v4Count, step }),
  z.object({ ...v4ItemBase, kind: z.literal("calculator"), done: z.boolean(), amount }),
  z.object({ ...v4ItemBase, kind: z.literal("kanban"), stage }),
]);

const v4ListSchema = z
  .object({
    name: nameSchema,
    kind: z.enum(listKinds),
    archived: z
      .boolean()
      .optional()
      .describe("Keep archived lists out of the initial free selection."),
    icon: z.enum(listIcons),
    color: z.enum(listColors),
    hideCheckboxes: z.boolean(),
    showTotal: z.boolean(),
    showCompleted: z.boolean(),
    itemSort: z.object({ by: z.enum(itemSorts), ascending: z.boolean() }),
    tags: z
      .array(nameSchema)
      .max(limits.tagsPerList)
      .describe("Names that differ only in case become one tag."),
    items: z
      .array(v4ItemSchema)
      .max(limits.itemsPerList)
      .describe(
        "In the list's manual order. Outside a multi list, every item has the list's kind.",
      ),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .refine((list) => list.kind === "multi" || list.items.every((item) => item.kind === list.kind), {
    error: "invalid_input",
    path: ["items"],
  });

export const v4ImportPayloadSchema = z
  .object({
    lists: z
      .array(v4ListSchema)
      .max(limits.listsPerAccount)
      .describe("Every list on the device that the person owns, read from v4's local database."),
  })
  .refine(
    (payload) =>
      payload.lists.reduce((total, list) => total + list.items.length, 0) <= limits.importedItems,
    { error: "invalid_input", path: ["lists"] },
  )
  .describe(`At most ${limits.importedItems} items in all.`);

export const v4ImportReceiptSchema = z.object({
  importedAt: timestamp,
  listsCount: z.int().min(0),
  itemsCount: z.int().min(0),
  tagsCount: z.int().min(0),
  clampedStepperCount: z.int().min(0).describe("Stepper items whose negative count became 0."),
});

export const v4ImportResultSchema = v4ImportReceiptSchema.extend({
  alreadyImported: z
    .boolean()
    .describe(
      "The account had already imported, so nothing was added and this is the first receipt.",
    ),
});

export const v4FreeLimits = { lists: 3, items: 100, tags: 3 } as const;

export const v4ActiveListsSchema = z.object({
  listIds: z
    .array(z.uuid())
    .max(v4FreeLimits.lists)
    .refine((ids) => new Set(ids).size === ids.length),
});
export type V4ActiveLists = z.infer<typeof v4ActiveListsSchema>;

export function eligibleV4Import(receipt: Pick<V4ImportReceipt, "listsCount"> | null | undefined) {
  return (receipt?.listsCount ?? 0) > 0;
}

export function isV4FreeKind(kind: ListKind) {
  return kind === "simple" || kind === "stepper";
}

export function v4InitialLists(
  lists: readonly { id: string; kind: ListKind; archived?: boolean }[],
) {
  return lists
    .filter((list) => !list.archived && isV4FreeKind(list.kind))
    .slice(0, v4FreeLimits.lists)
    .map((list) => list.id);
}

export const v4ImportStatusSchema = z.object({
  receipt: v4ImportReceiptSchema
    .nullable()
    .describe("The account's import, or null while the import is still on offer."),
});

export type V4ImportPayload = z.input<typeof v4ImportPayloadSchema>;
export type V4ImportReceipt = z.infer<typeof v4ImportReceiptSchema>;
export type V4ImportResult = z.infer<typeof v4ImportResultSchema>;
export type V4ImportStatus = z.infer<typeof v4ImportStatusSchema>;

interface ImportedItemBase {
  name: string;
  notes: string;
  url: string | null;
  tag: number | null;
  createdAt: string;
  updatedAt: string;
}

export type ImportedItem =
  | (ImportedItemBase & { kind: "simple"; done: boolean })
  | (ImportedItemBase & { kind: "stepper"; done: boolean; count: number; step: number })
  | (ImportedItemBase & { kind: "calculator"; done: boolean; amount: number })
  | (ImportedItemBase & { kind: "kanban"; stage: Stage });

export interface ImportedList {
  archived?: boolean;
  name: string;
  kind: ListKind;
  icon: ListIcon;
  color: ListColor;
  hideCheckboxes: boolean;
  showTotal: boolean;
  preferences: { showCompleted: boolean; itemSort: { by: ItemSort; ascending: boolean } };
  tags: string[];
  items: ImportedItem[];
  createdAt: string;
  updatedAt: string;
}

export interface V4ImportPlan {
  lists: ImportedList[];
  counts: Omit<V4ImportReceipt, "importedAt">;
}

function tagKey(name: string) {
  return name.toLocaleLowerCase();
}

export function normalizeV4Import(payload: z.output<typeof v4ImportPayloadSchema>): V4ImportPlan {
  let clampedStepperCount = 0;
  const lists = payload.lists.map((list): ImportedList => {
    const tagIndex = new Map<string, number>();
    const tags: string[] = [];
    for (const name of list.tags) {
      if (tagIndex.has(tagKey(name))) continue;
      tagIndex.set(tagKey(name), tags.length);
      tags.push(name);
    }
    const items = list.items.map((item): ImportedItem => {
      const tag = item.tag === null ? null : (tagIndex.get(tagKey(item.tag)) ?? null);
      if (item.kind !== "stepper" || item.count >= 0) return { ...item, tag };
      clampedStepperCount += 1;
      return { ...item, tag, count: 0 };
    });
    const { showCompleted, itemSort, ...settings } = list;
    return { ...settings, preferences: { showCompleted, itemSort }, tags, items };
  });
  return {
    lists,
    counts: {
      listsCount: lists.length,
      itemsCount: lists.reduce((total, list) => total + list.items.length, 0),
      tagsCount: lists.reduce((total, list) => total + list.tags.length, 0),
      clampedStepperCount,
    },
  };
}
