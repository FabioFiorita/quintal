import { z } from "zod";
import { deviceIdSchema, spacedTextSchema, versionSchema } from "@quintal/api/contracts";
import { accountErrorCodes, emailSchema } from "@quintal/auth/contracts";
import { subscriptionErrorCodes } from "@quintal/subscriptions/contracts";
import { aiFailedCode, aiLimitReachedErrorSchema, type AiErrorCode } from "@quintal/ai/contracts";
import { assistantErrorCodes, type AssistantErrorCode } from "../assistants/values.pure.ts";
import { stages } from "./stages.pure.ts";
import {
  itemKinds,
  itemSorts,
  isLink,
  limits,
  listColors,
  listIcons,
  listKinds,
  listsErrorCodes,
  listSorts,
  newItemDefaults,
  roles,
  type ItemKind,
  type ListKind,
  type ListsErrorCode,
} from "./values.pure.ts";

export type ApiErrorCode =
  | ListsErrorCode
  | (typeof accountErrorCodes)[number]
  | (typeof subscriptionErrorCodes)[number]
  | AssistantErrorCode
  | AiErrorCode;

const invalidNameCode = "invalid_name";
const invalidUrlCode = "invalid_url";

export const nameSchema = spacedTextSchema
  .refine((value) => value.length >= 1 && value.length <= limits.nameLength, {
    error: invalidNameCode,
  })
  .describe(`Trimmed and whitespace-collapsed before the 1–${limits.nameLength} character check.`);

const toThousandths = (value: number) => Math.round(value * 1000) / 1000;
const count = z.number().overwrite(toThousandths).min(0).max(limits.count);
const step = z.number().overwrite(toThousandths).positive().max(limits.step);
const notes = z.string().max(limits.notesLength);
const url = z
  .string()
  .trim()
  .max(limits.urlLength)
  .refine(isLink, { error: invalidUrlCode })
  .nullable()
  .describe("An http or https link; null for none.");
const amount = z.number().min(-limits.amount).max(limits.amount);
const stage = z.enum(stages);
const timestamp = z.iso.datetime();

export const itemValueSchemas = { toThousandths, step, notes, url, amount, stage, timestamp };

const itemBase = {
  id: z.uuid(),
  listId: z.uuid(),
  name: z.string(),
  notes: z.string(),
  url: z.string().nullable(),
  tagId: z.uuid().nullable().describe("The list's tag this item has, if any."),
  addedBy: z
    .string()
    .nullable()
    .describe("The account that added the item; null when nobody on the list added it."),
  version: versionSchema.describe(
    "Goes up with each edit; ticks, steps and moves leave it unchanged.",
  ),
  createdAt: timestamp,
  updatedAt: timestamp,
};

export const itemSchema = z.discriminatedUnion("kind", [
  z.object({ ...itemBase, kind: z.literal("simple"), done: z.boolean() }),
  z.object({ ...itemBase, kind: z.literal("stepper"), done: z.boolean(), count, step }),
  z.object({
    ...itemBase,
    kind: z.literal("calculator"),
    done: z.boolean(),
    count: count
      .default(newItemDefaults.calculator.count)
      .describe("How many at that amount; the totals add up count × amount."),
    amount,
  }),
  z.object({ ...itemBase, kind: z.literal("kanban"), stage }),
]);

export const listPreferencesSchema = z.object({
  showCompleted: z.boolean(),
  itemSort: z.object({ by: z.enum(itemSorts), ascending: z.boolean() }),
});

export const updateListPreferencesSchema = listPreferencesSchema.partial();

export const accountPreferencesSchema = z.object({
  listSort: z.object({ by: z.enum(listSorts), ascending: z.boolean() }),
  lastListId: z.uuid().nullable().describe("The list the account had open last, if any."),
});

export const updateAccountPreferencesSchema = accountPreferencesSchema.partial();

export const listSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  kind: z.enum(listKinds),
  icon: z.enum(listIcons),
  color: z.enum(listColors),
  hideCheckboxes: z.boolean().describe("Rows show no tick circle; kanban lists ignore it."),
  showTotal: z.boolean(),
  role: z
    .enum(roles)
    .describe("owner for the account's own lists, editor for lists shared with it."),
  shared: z
    .boolean()
    .describe("The list has editors or pending invitations; always true for an editor."),
  itemCount: z.int().min(0),
  doneCount: z.int().min(0),
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const listsSchema = z.array(listSchema).max(limits.listsPerAccount);
export const tagSchema = z.object({ id: z.uuid(), name: z.string() });

const memberSchema = z.object({
  id: z.string(),
  name: z.string().describe("Empty until the person gives a name."),
  email: z.string(),
  role: z.enum(roles),
});

export const attachmentSchema = z.object({
  id: z.uuid(),
  itemId: z.uuid(),
  name: z.string(),
  type: z.string().describe("The file's media type, such as image/png."),
  size: z.int().min(0).max(limits.attachmentBytes).describe("In bytes."),
  addedBy: z.string().describe("The account that added the file to this list."),
  createdAt: timestamp,
});

export type Attachment = z.infer<typeof attachmentSchema>;

const viewableImageTypes = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/heic",
  "image/heif",
  "image/bmp",
]);

export function isImage(attachment: Pick<Attachment, "type">) {
  return viewableImageTypes.has(attachment.type);
}

export function hasThumbnail(
  attachment: Pick<Attachment, "type" | "size">,
  thumbnailBytes: number = limits.thumbnailBytes,
) {
  return isImage(attachment) && attachment.size <= thumbnailBytes;
}

export const listDetailSchema = listSchema.extend({
  members: z
    .array(memberSchema)
    .max(limits.collaboratorsPerList + 1)
    .describe("The owner first, then editors in the order they joined."),
  items: z.array(itemSchema).max(limits.itemsPerList),
  attachments: z
    .array(attachmentSchema)
    .default([])
    .describe("The files on the list's items, oldest first."),
  tags: z.array(tagSchema).max(limits.tagsPerList).describe("The list's tags, by name."),
  preferences: listPreferencesSchema.describe("How this account sorts and filters the list."),
});

const newId = deviceIdSchema.describe(
  "Made by the device, so a list or item exists before the server has seen it.",
);

export const createListSchema = z.object({
  id: newId,
  name: nameSchema,
  kind: z.enum(listKinds),
  icon: z.enum(listIcons).optional(),
  color: z.enum(listColors).optional(),
  hideCheckboxes: z.boolean().optional(),
  showTotal: z.boolean().optional().describe("Defaults to true for calculator lists."),
});

export const updateListSchema = z.object({
  name: nameSchema.optional(),
  kind: z
    .enum(listKinds)
    .optional()
    .describe(
      "Converts every item. Done kanban cards become ticked and back, and a multi list keeps each item's kind.",
    ),
  icon: z.enum(listIcons).optional(),
  color: z.enum(listColors).optional(),
  hideCheckboxes: z.boolean().optional(),
  showTotal: z.boolean().optional(),
});

export const duplicateListSchema = z.object({
  id: newId,
  name: nameSchema.describe('The copy\'s name, worded by the app, such as "Groceries Copy".'),
});

const itemChanges = {
  done: z.boolean().optional(),
  count: count.optional(),
  step: step.optional(),
  amount: amount.optional(),
  stage: stage.optional(),
};

export const itemCreatedHeader = "Tastik-Item-Created";

export const newItemSchema = z.object({
  name: nameSchema,
  kind: z
    .enum(itemKinds)
    .optional()
    .describe("Defaults to the list's kind, or simple in a multi list."),
  notes: notes.optional(),
  url: url.optional(),
  tagId: z.uuid().nullable().optional(),
  ...itemChanges,
});

export const createItemSchema = newItemSchema.extend({
  id: newId.describe("Sending the same add twice to the same list returns the item made first."),
  before: z
    .uuid()
    .nullable()
    .optional()
    .describe("The item it goes in front of. Left out, or no longer there: the end of the list."),
});

export const updateItemSchema = z.object({
  tagId: z.uuid().nullable().optional(),
  name: nameSchema.optional(),
  notes: notes.optional(),
  url: url.optional(),
  kind: z.enum(itemKinds).optional().describe("Only in a multi list; converts the item's state."),
  version: versionSchema
    .optional()
    .describe(
      "The version the edit was made on. Required when changing anything but done, count or stage; a stale one answers 409 item_changed.",
    ),
  ...itemChanges,
});

export const duplicateItemSchema = z.object({ id: newId });

export const attachmentNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(limits.attachmentNameLength)
  .refine((value) => !/\p{Cc}/u.test(value))
  .describe(`The file's name, 1–${limits.attachmentNameLength} characters.`);

export const mediaType = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/;

export const attachmentTypeSchema = z
  .string()
  .optional()
  .transform((value) => {
    const type = value?.split(";")[0]?.trim().toLowerCase() ?? "";
    return mediaType.test(type) ? type : "application/octet-stream";
  })
  .describe("The file's media type; anything unreadable becomes application/octet-stream.");

export const addAttachmentQuerySchema = z.object({ name: attachmentNameSchema });

export const createTagSchema = z.object({
  id: newId,
  name: nameSchema.describe("Unique in the list, ignoring case."),
});
export const renameTagSchema = z.object({ name: nameSchema });

const chosenItems = z
  .array(z.uuid())
  .min(1)
  .max(limits.itemsPerList)
  .describe("Ids that are no longer in the list are skipped.");

export function additionSnapshot(item: Item) {
  return {
    id: item.id,
    version: item.version,
    updatedAt: item.updatedAt,
    state: item.kind === "kanban" ? item.stage : item.done,
    count: "count" in item ? item.count : null,
  };
}

export const itemEditSchema = z.object({
  id: z.uuid(),
  version: versionSchema.describe(
    "The version the edit was made on. An item someone changed since then keeps their change.",
  ),
  name: nameSchema.optional(),
  notes: notes.optional(),
  url: url.optional(),
  tagId: z.uuid().nullable().optional(),
});

export const bulkItemsSchema = z.discriminatedUnion("action", [
  z.object({
    action: z
      .literal("edit")
      .describe("Edits several items at once. Ticks, counts and the order stay as they are."),
    edits: z.array(itemEditSchema).min(1).max(limits.organizedItems),
  }),
  z.object({
    action: z.literal("undoAdd"),
    expected: z
      .array(
        z.object({
          id: z.uuid(),
          version: versionSchema,
          updatedAt: timestamp,
          state: z.union([z.boolean(), stage]),
          count: count.nullable(),
        }),
      )
      .min(1)
      .max(limits.smartAddItems),
  }),
  z.object({
    action: z.literal("complete"),
    itemIds: chosenItems
      .optional()
      .describe("Every item when left out. Kanban cards move to Done."),
  }),
  z.object({
    action: z.literal("reopen"),
    itemIds: chosenItems
      .optional()
      .describe("Every item when left out. Done kanban cards move back to To do."),
  }),
  z.object({ action: z.literal("delete"), itemIds: chosenItems }),
  z.object({
    action: z.literal("tag"),
    itemIds: chosenItems,
    tagId: z.uuid().nullable().describe("null clears the tag."),
  }),
  z.object({
    action: z.literal("deleteCompleted").describe("Removes ticked items and Done cards."),
  }),
  z.object({
    action: z
      .literal("reverseSigns")
      .describe("Flips every calculator amount in the list, hidden rows included."),
  }),
]);

export const moveItemSchema = z.object({
  before: z
    .uuid()
    .nullable()
    .describe("The item this one goes in front of, or null for the end of the list."),
  stage: stage.optional().describe("The kanban column the item moves to."),
});

export const smartAddSchema = z.object({
  note: z
    .string()
    .trim()
    .min(1)
    .max(limits.smartAddNoteLength)
    .describe('What the person typed or pasted, such as "milk, a dozen eggs, 2 coffee 8.90".'),
});

export const itemPreviewSchema = z.object({
  items: z.array(newItemSchema).min(1).max(limits.smartAddItems),
  fallback: z.boolean(),
  cut: z.boolean(),
});
export type ItemPreview = z.infer<typeof itemPreviewSchema>;

export const smartAddResultSchema = z.object({
  items: z
    .array(itemSchema)
    .min(1)
    .max(limits.smartAddItems)
    .describe("The items added at the end of the list, in the note's order."),
  fallback: z
    .boolean()
    .describe("The model couldn't read the note, so the note became one item as written."),
  cut: z
    .boolean()
    .default(false)
    .describe(
      "The note held more items than Smart Add adds at once, so only the first ones were added.",
    ),
});

export const organizeItemsSchema = z.discriminatedUnion("scope", [
  z.object({
    scope: z.literal("item").describe("One item, finished or not."),
    itemId: z.uuid(),
  }),
  z.object({
    scope: z
      .literal("list")
      .describe("The list's items. Finished ones, ticked or in Done, stay as they are."),
    itemIds: z
      .array(z.uuid())
      .min(1)
      .max(limits.organizedItems)
      .describe(
        `The items to organize. Ones that already have a short name, no link in it and a tag are left out. Each ${limits.organizedPerRequest} of the rest use one AI request.`,
      ),
  }),
]);

export const organizeAnswerSchema = z.object({
  items: z.array(
    z.object({
      item: z.int().describe("The item's number."),
      title: z
        .string()
        .nullable()
        .describe("The short name, in the item's own words. null to keep the name."),
      tag: z
        .string()
        .nullable()
        .describe("The name of the list's tag that fits, exactly as listed. null for none."),
    }),
  ),
});

export const organizedItemsSchema = z.object({
  changes: z
    .array(
      z.object({
        before: z.object({
          name: z.string(),
          notes: z.string(),
          url: z.string().nullable(),
          tagId: z.uuid().nullable(),
        }),
        edit: itemEditSchema,
      }),
    )
    .max(limits.organizedItems)
    .describe(
      "What would change, saved nowhere. Send the edits the person accepts to items/bulk, and what they replace to undo them.",
    ),
  unread: z
    .int()
    .min(0)
    .describe("Items left as they are because the model failed on their part of the list."),
});

export const describeListSchema = z.object({
  id: newId.describe(
    "Sending the same description twice with this id returns the list made first.",
  ),
  description: z
    .string()
    .trim()
    .min(1)
    .max(limits.descriptionLength)
    .describe('The list the person wants, such as "Packing for a beach weekend".'),
});

export const createStarterListSchema = createListSchema
  .pick({ name: true, kind: true, icon: true, color: true })
  .extend({
    id: newId.describe(
      "An account gets one starter list: sending it again, with this id or another, returns the list made first.",
    ),
    items: z
      .array(newItemSchema.omit({ tagId: true }))
      .max(limits.itemsPerList)
      .describe("The list's first items, in order."),
  });

const itemDraftSchema = z.object({
  name: nameSchema.describe(
    "The item's name in the note's language, without the count or amount held in other fields.",
  ),
  kind: z
    .enum(itemKinds)
    .nullable()
    .describe("Only in a multi list: the kind that fits this item. null elsewhere."),
  count: count
    .nullable()
    .describe(
      "Stepper items: how many, such as 12 for a dozen eggs. Calculator items: how many at that amount each, only when the amount is for one. null when none is given.",
    ),
  amount: amount
    .nullable()
    .describe(
      "Calculator items: the price or amount, negative for money back. null when none is given.",
    ),
  stage: stage.nullable().describe("Kanban items: the column the item belongs in. null for To do."),
});

const smartAddDraftSchema = itemDraftSchema.extend({
  name: nameSchema.describe(
    "A short, scannable title in the note's language, like one line on a list, without the details, link, count or amount held in other fields.",
  ),
  notes: z
    .string()
    .nullable()
    .describe(
      "The details the note gives about this item beyond its name, in the note's words. null when the name says it all.",
    ),
  url: z
    .string()
    .nullable()
    .describe("A web link the note gives for this item, starting with http. null when none."),
  tag: z
    .string()
    .nullable()
    .describe("The name of the list's tag that fits this item, exactly as listed. null for none."),
});

export const smartAddAnswerSchema = z.object({
  items: z.array(smartAddDraftSchema).min(1),
});

export const describedListAnswerSchema = z.object({
  name: nameSchema.describe("A short name for the list, in the description's language."),
  kind: z.enum(listKinds),
  icon: z.enum(listIcons),
  items: z.array(itemDraftSchema).min(limits.describedItems.min).max(limits.describedItems.max),
});

const listDraftSchema = describedListAnswerSchema.extend({
  items: z
    .array(itemDraftSchema)
    .min(1)
    .max(limits.draftedItems)
    .describe("Every item the list should have now, in order."),
});

export const listMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1)
    .max(limits.descriptionLength)
    .describe('What the person wrote or said, such as "Packing for a beach weekend".'),
  soFar: listDraftSchema
    .optional()
    .describe("The list this conversation has put together, which nobody saved yet."),
  replied: z
    .string()
    .max(limits.replyLength)
    .optional()
    .describe('What the last answer said, so a short message such as "three days" makes sense.'),
});

export const listAnswerSchema = z.object({
  list: listDraftSchema
    .nullable()
    .describe("The whole list as it should be now. null when there is nothing to make one from."),
  reply: z.string().describe("What to say back, in the person's language."),
  suggestions: z
    .array(z.string())
    .describe("Short answers the person can tap instead of writing. Empty when nothing is asked."),
});

export const listReplySchema = z.object({
  list: listDraftSchema
    .nullable()
    .describe("The whole list so far, saved nowhere; null when the message held no list."),
  reply: z.string().max(limits.replyLength),
  suggestions: z.array(z.string().max(limits.suggestionLength)).max(limits.suggestions),
});

export const createDraftedListSchema = listDraftSchema.extend({
  id: newId.describe("Sending the same list twice with this id returns the list made first."),
});

export type ListDraft = z.infer<typeof listDraftSchema>;
export type ListMessage = z.input<typeof listMessageSchema>;
export type ListReply = z.infer<typeof listReplySchema>;
export type CreateDraftedList = z.input<typeof createDraftedListSchema>;

export function listReplyFrom({
  list,
  reply,
  suggestions,
}: z.infer<typeof listAnswerSchema>): ListReply {
  const short = suggestions
    .map((suggestion) => suggestion.trim())
    .filter(({ length }) => length > 0 && length <= limits.suggestionLength);
  return {
    list,
    reply: reply.trim().slice(0, limits.replyLength),
    suggestions: [...new Set(short)].slice(0, limits.suggestions),
  };
}

export type ItemDraft = z.infer<typeof itemDraftSchema>;
export type SmartAddDraft = z.infer<typeof smartAddDraftSchema>;
export type NewItem = z.output<typeof newItemSchema>;

function draftKind(listKind: ListKind, draft: ItemDraft): ItemKind {
  if (listKind !== "multi") return listKind;
  if (draft.kind !== null) return draft.kind;
  if (draft.amount !== null) return "calculator";
  if (draft.count !== null) return "stepper";
  if (draft.stage !== null) return "kanban";
  return "simple";
}

function kindFromDraft(listKind: ListKind, draft: ItemDraft): NewItem {
  const kind = draftKind(listKind, draft);
  const { name } = draft;
  switch (kind) {
    case "simple":
      return { name, kind };
    case "stepper":
      return draft.count === null ? { name, kind } : { name, kind, count: draft.count };
    case "calculator":
      return {
        name,
        kind,
        ...(draft.count === null ? {} : { count: draft.count }),
        ...(draft.amount === null ? {} : { amount: draft.amount }),
      };
    case "kanban":
      return draft.stage === null ? { name, kind } : { name, kind, stage: draft.stage };
  }
}

type TagIdNamed = (name: string) => string | undefined;

function detailsFromDraft(
  draft: ItemDraft & Partial<Pick<SmartAddDraft, "notes" | "url" | "tag">>,
  tagIdNamed: TagIdNamed,
): Pick<NewItem, "notes" | "url" | "tagId"> {
  const notes = draft.notes?.trim().slice(0, limits.notesLength) ?? "";
  const link = url.safeParse(draft.url ?? null);
  const tagName = draft.tag;
  const tagId = tagName ? tagIdNamed(tagName) : undefined;
  return {
    ...(notes === "" ? {} : { notes }),
    ...(link.success && link.data !== null ? { url: link.data } : {}),
    ...(tagId === undefined ? {} : { tagId }),
  };
}

export function itemFromDraft(
  listKind: ListKind,
  draft: ItemDraft & Partial<Pick<SmartAddDraft, "notes" | "url" | "tag">>,
  tagIdNamed: TagIdNamed = () => undefined,
): NewItem {
  return { ...kindFromDraft(listKind, draft), ...detailsFromDraft(draft, tagIdNamed) };
}

function firstSmartAddDrafts(drafts: readonly SmartAddDraft[]) {
  return {
    drafts: drafts.slice(0, limits.smartAddItems),
    cut: drafts.length > limits.smartAddItems,
  };
}

export function previewDrafts(
  kind: ListKind,
  note: string,
  drafts: readonly SmartAddDraft[] | undefined,
  tagIdNamed: TagIdNamed,
): ItemPreview {
  if (!drafts) return { items: [noteAsItem(kind, note)], fallback: true, cut: false };
  const first = firstSmartAddDrafts(drafts);
  return {
    items: first.drafts.map((draft) => itemFromDraft(kind, draft, tagIdNamed)),
    fallback: false,
    cut: first.cut,
  };
}

export function noteAsItem(listKind: ListKind, note: string): NewItem {
  const kind = listKind === "multi" ? "simple" : listKind;
  const written = note.trim().replace(/\s+/g, " ");
  if (written.length <= limits.nameLength) return { name: written, kind };
  const name = `${written.slice(0, limits.nameLength - 1).trimEnd()}…`;
  return { name, kind, notes: note.trim() };
}

const refusalCodes = [
  ...listsErrorCodes,
  ...accountErrorCodes,
  ...subscriptionErrorCodes,
  ...assistantErrorCodes,
] as const;

export const apiErrorSchema = z.object({ error: z.enum(refusalCodes) });

export const apiErrorWithAiSchema = z
  .union([z.object({ error: z.enum([...refusalCodes, aiFailedCode]) }), aiLimitReachedErrorSchema])
  .describe(
    "Smart Add, Describe a list and Organize may also refuse with ai_limit_reached or ai_failed.",
  );

export const inviteSchema = z.object({
  email: emailSchema.describe("The person can accept after signing in with this address."),
});

export const invitationSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  createdAt: timestamp,
});

export const invitationsSchema = z.array(invitationSchema).max(limits.collaboratorsPerList);

const receivedInvitationSchema = z.object({
  id: z.uuid(),
  list: listSchema.pick({ id: true, name: true, kind: true, icon: true, color: true }),
  from: z.object({ name: z.string(), email: z.string() }).describe("The list's owner."),
  createdAt: timestamp,
});

export const receivedInvitationsSchema = z.array(receivedInvitationSchema);

export const liveSocket = {
  path: "/api/live",
  changed: "changed",
  removed: "removed",
  removedCode: 4403,
} as const;

export const liveTicketSchema = z.object({
  ticket: z
    .string()
    .describe(
      'Opens the list\'s live connection at /api/live?ticket=…, which sends "changed" whenever someone changes the list, and "removed" before it closes for someone who lost the list.',
    ),
  expiresAt: timestamp.describe("Open the connection before this time."),
});

export type Item = z.infer<typeof itemSchema>;
export type Member = z.infer<typeof memberSchema>;
export type Invite = z.input<typeof inviteSchema>;
export type Invitation = z.infer<typeof invitationSchema>;
export type ReceivedInvitation = z.infer<typeof receivedInvitationSchema>;
export type LiveTicket = z.infer<typeof liveTicketSchema>;
export type List = z.infer<typeof listSchema>;
export type Lists = z.infer<typeof listsSchema>;
export type ListDetail = z.infer<typeof listDetailSchema>;
export type CreateList = z.input<typeof createListSchema>;
export type UpdateList = z.input<typeof updateListSchema>;
export type CreateItem = z.input<typeof createItemSchema>;
export type UpdateItem = z.input<typeof updateItemSchema>;
export type MoveItem = z.input<typeof moveItemSchema>;
export type ApiError = z.infer<typeof apiErrorWithAiSchema>;
export type ListPreferences = z.infer<typeof listPreferencesSchema>;
export type UpdateListPreferences = z.input<typeof updateListPreferencesSchema>;
export type AccountPreferences = z.infer<typeof accountPreferencesSchema>;
export type UpdateAccountPreferences = z.input<typeof updateAccountPreferencesSchema>;
export type DuplicateList = z.input<typeof duplicateListSchema>;
export type DuplicateItem = z.input<typeof duplicateItemSchema>;
export type BulkItems = z.input<typeof bulkItemsSchema>;
export type OrganizeItems = z.input<typeof organizeItemsSchema>;
export type OrganizeAnswer = z.infer<typeof organizeAnswerSchema>;
export type OrganizedItems = z.infer<typeof organizedItemsSchema>;
export type SmartAdd = z.input<typeof smartAddSchema>;
export type SmartAddResult = z.infer<typeof smartAddResultSchema>;
export type DescribeList = z.input<typeof describeListSchema>;
export type CreateStarterList = z.input<typeof createStarterListSchema>;
export type Tag = z.infer<typeof tagSchema>;
export type CreateTag = z.input<typeof createTagSchema>;
export type RenameTag = z.input<typeof renameTagSchema>;

export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(limits.searchLength.min)
    .max(limits.searchLength.max)
    .describe(
      "Matches list names, item names and notes, and tag names, ignoring case and Portuguese accents.",
    ),
});

const listReference = listSchema.pick({
  id: true,
  name: true,
  kind: true,
  icon: true,
  color: true,
});

const searchResultSchema = z.discriminatedUnion("match", [
  z.object({ match: z.literal("list"), list: listReference }),
  z.object({ match: z.literal("item"), list: listReference, item: itemSchema }),
  z.object({ match: z.literal("tag"), list: listReference, tag: tagSchema }),
]);

export const searchResultsSchema = z.object({
  results: z.array(searchResultSchema).max(limits.searchResults),
  more: z.boolean().describe("More matches exist than the results hold."),
});

export type SearchResult = z.infer<typeof searchResultSchema>;
export type SearchResults = z.infer<typeof searchResultsSchema>;
