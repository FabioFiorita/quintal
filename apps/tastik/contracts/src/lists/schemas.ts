import { z } from "zod";
import { accountErrorCodes } from "../accounts/schemas.ts";
import { subscriptionErrorCodes } from "../subscriptions/schemas.ts";

export const listKinds = ["simple", "stepper", "calculator", "kanban", "multi"] as const;
export const itemKinds = ["simple", "stepper", "calculator", "kanban"] as const;
export const stages = ["todo", "doing", "done"] as const;

export type ListKind = (typeof listKinds)[number];
export type ItemKind = (typeof itemKinds)[number];
export type Stage = (typeof stages)[number];

export const limits = {
  nameLength: 120,
  listsPerAccount: 1_000,
  itemsPerList: 5_000,
  count: 1_000_000,
  step: 1_000,
  amount: 1_000_000_000,
} as const;

export const itemFields = {
  simple: ["done"],
  stepper: ["done", "count", "step"],
  calculator: ["done", "amount"],
  kanban: ["stage"],
} as const satisfies Record<ItemKind, readonly string[]>;

export const newItemDefaults = {
  simple: { done: false },
  stepper: { done: false, count: 1, step: 1 },
  calculator: { done: false, amount: 0 },
  kanban: { stage: "todo" },
} as const;

export const apiErrorCodes = [
  "not_signed_in",
  "invalid_input",
  "list_not_found",
  "item_not_found",
  "item_kind_not_allowed",
  "list_limit_reached",
  "item_limit_reached",
  "too_many_changes",
  "id_taken",
] as const;

export type ApiErrorCode =
  | (typeof apiErrorCodes)[number]
  | (typeof accountErrorCodes)[number]
  | (typeof subscriptionErrorCodes)[number];

export const invalidNameCode = "invalid_name";

const name = z
  .string()
  .overwrite((value) => value.trim().replace(/\s+/g, " "))
  .refine((value) => value.length >= 1 && value.length <= limits.nameLength, {
    message: invalidNameCode,
  })
  .describe(`Trimmed and whitespace-collapsed before the 1–${limits.nameLength} character check.`);

const count = z.int().min(0).max(limits.count);
const step = z.int().min(1).max(limits.step);
const amount = z.number().min(-limits.amount).max(limits.amount);
const stage = z.enum(stages);
const timestamp = z.iso.datetime();

const itemBase = {
  id: z.uuid(),
  listId: z.uuid(),
  name: z.string(),
  createdAt: timestamp,
  updatedAt: timestamp,
};

export const itemSchema = z.discriminatedUnion("kind", [
  z.object({ ...itemBase, kind: z.literal("simple"), done: z.boolean() }),
  z.object({ ...itemBase, kind: z.literal("stepper"), done: z.boolean(), count, step }),
  z.object({ ...itemBase, kind: z.literal("calculator"), done: z.boolean(), amount }),
  z.object({ ...itemBase, kind: z.literal("kanban"), stage }),
]);

export const listSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  kind: z.enum(listKinds),
  showTotal: z.boolean(),
  itemCount: z.int().min(0),
  doneCount: z.int().min(0),
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const listsSchema = z.array(listSchema).max(limits.listsPerAccount);
export const listDetailSchema = listSchema.extend({
  items: z.array(itemSchema).max(limits.itemsPerList),
});

const newId = z
  .uuid()
  .describe("Made by the device, so a list or item exists before the server has seen it.");

export const createListSchema = z.object({
  id: newId,
  name,
  kind: z.enum(listKinds),
  showTotal: z.boolean().optional().describe("Defaults to true for calculator lists."),
});

export const updateListSchema = z.object({
  name: name.optional(),
  showTotal: z.boolean().optional(),
});

const itemChanges = {
  done: z.boolean().optional(),
  count: count.optional(),
  step: step.optional(),
  amount: amount.optional(),
  stage: stage.optional(),
};

export const createItemSchema = z.object({
  id: newId,
  name,
  kind: z
    .enum(itemKinds)
    .optional()
    .describe("Defaults to the list's kind, or simple in a multi list."),
  ...itemChanges,
});

export const updateItemSchema = z.object({ name: name.optional(), ...itemChanges });

export const moveItemSchema = z.object({
  before: z
    .uuid()
    .nullable()
    .describe("The item this one goes in front of, or null for the end of the list."),
  stage: stage.optional().describe("The kanban column the item moves to."),
});

export const apiErrorSchema = z.object({
  error: z.enum([...apiErrorCodes, ...accountErrorCodes, ...subscriptionErrorCodes]),
});

export type Item = z.infer<typeof itemSchema>;
export type List = z.infer<typeof listSchema>;
export type Lists = z.infer<typeof listsSchema>;
export type ListDetail = z.infer<typeof listDetailSchema>;
export type CreateList = z.input<typeof createListSchema>;
export type UpdateList = z.input<typeof updateListSchema>;
export type CreateItem = z.input<typeof createItemSchema>;
export type UpdateItem = z.input<typeof updateItemSchema>;
export type MoveItem = z.input<typeof moveItemSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
