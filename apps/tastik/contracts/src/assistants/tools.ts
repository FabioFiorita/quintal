import { z } from "zod";
import {
  attachmentNameSchema,
  createItemSchema,
  nameSchema,
  searchQuerySchema,
  updateItemSchema,
} from "../lists/schemas.ts";
import { limits, listColors, listIcons, listKinds } from "../lists/values.pure.ts";

const listId = z.uuid().describe("The list's id, from list_lists, search or create_list.");
const itemId = z.uuid().describe("The item's id, from get_list, search or add_items.");
const tagName = nameSchema.describe(
  "The tag's name. A tag the list doesn't have yet is made, ignoring case.",
);

const assistantItemSchema = createItemSchema
  .omit({ id: true, tagId: true })
  .extend({ tag: tagName.optional() });

export const listListsToolSchema = z.object({});

export const getListToolSchema = z.object({ listId });

export const searchToolSchema = z.object({ query: searchQuerySchema.shape.q });

export const createListToolSchema = z.object({
  name: nameSchema,
  kind: z
    .enum(listKinds)
    .default("simple")
    .describe(
      "simple ticks items; stepper counts them; calculator adds up amounts, each times its count; kanban moves them through todo, doing and done; multi mixes them.",
    ),
  icon: z.enum(listIcons).optional(),
  color: z.enum(listColors).optional(),
  tags: z.array(tagName).max(limits.tagsPerList).default([]),
  items: z.array(assistantItemSchema).max(limits.smartAddItems).default([]),
});

export const addItemsToolSchema = z.object({
  listId,
  items: z.array(assistantItemSchema).min(1).max(limits.smartAddItems),
});

export const updateItemToolSchema = updateItemSchema
  .omit({ tagId: true, version: true, done: true })
  .extend({
    listId,
    itemId,
    tag: tagName.nullable().optional().describe("A tag name, or null to take the tag off."),
  });

export const toggleItemToolSchema = z.object({
  listId,
  itemId,
  done: z
    .boolean()
    .describe("true ticks the item, or moves a kanban item to done; false reopens it."),
});

export const createUploadLinkToolSchema = z.object({
  listId,
  itemId,
  filename: attachmentNameSchema,
  contentType: z
    .string()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/)
    .describe("The file's media type, such as image/png."),
  size: z.int().min(1).describe("The file's size in bytes."),
});
