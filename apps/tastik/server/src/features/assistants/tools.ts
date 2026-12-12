import { z } from "zod";
import {
  addItemsToolSchema,
  createListToolSchema,
  createUploadLinkToolSchema,
  getListToolSchema,
  listListsToolSchema,
  searchToolSchema,
  toggleItemToolSchema,
  updateItemToolSchema,
} from "@tastik/contracts";
import { ensureUploadFits, type AttachmentsContext } from "../attachments/domain.ts";
import {
  addItems,
  bulkChangeItems,
  createListWithItems,
  createTag,
  getList,
  ListsError,
  listLists,
  sameName,
  search,
  tagIdNamed,
  updateItem,
  type ListDetail,
  type ListsContext,
  type NewItem,
  type Tag,
} from "../lists/domain.ts";
import type { ListRooms } from "../live/domain.ts";
import {
  createUploadLink,
  withoutAttribution,
  type Assistant,
  type AssistantsContext,
} from "./domain.ts";

export interface ToolContext {
  assistant: Assistant;
  lists: ListsContext;
  attachments: AttachmentsContext;
  assistants: AssistantsContext;
  rooms: ListRooms;
}

export type ToolAccess = "read" | "add" | "overwrite";

export interface Tool {
  name: string;
  title: string;
  description: string;
  access: ToolAccess;
  input: z.ZodType;
  run(context: ToolContext, input: unknown): Promise<Record<string, unknown>>;
}

function tool<Schema extends z.ZodType>(definition: {
  name: string;
  title: string;
  description: string;
  access: ToolAccess;
  input: Schema;
  run(context: ToolContext, input: z.output<Schema>): Promise<Record<string, unknown>>;
}): Tool {
  return definition as Tool;
}

function distinctNames(names: string[]) {
  return names.filter((name, index) => names.findIndex((other) => sameName(other, name)) === index);
}

async function tagIdsNamed(context: ListsContext, listId: string, names: string[]) {
  const tags = [...(await context.store.tags(listId))];
  for (const name of distinctNames(names)) {
    if (tags.some((tag) => sameName(tag.name, name))) continue;
    tags.push(await createTag(context, listId, { id: context.newId(), name }));
  }
  return (name: string) => tagIdNamed(tags)(name) ?? null;
}

function withoutTagName<Item extends { tag?: string | undefined }>(
  { tag, ...item }: Item,
  tagId: (name: string) => string | null,
): Omit<Item, "tag"> & { tagId?: string | null } {
  return tag === undefined ? item : { ...item, tagId: tagId(tag) };
}

function shownList({
  preferences: _preferences,
  members: _members,
  items,
  attachments,
  ...list
}: ListDetail) {
  return {
    ...list,
    items: items.map(withoutAttribution),
    attachments: attachments.map(withoutAttribution),
  };
}

function itemIn(list: ListDetail, itemId: string) {
  const item = list.items.find((entry) => entry.id === itemId);
  if (!item) throw new ListsError("item_not_found");
  return item;
}

export const tools: Tool[] = [
  tool({
    name: "list_lists",
    title: "List lists",
    description:
      "Every list the person keeps or shares, with its kind and how many items are done. Lists have no dates.",
    access: "read",
    input: listListsToolSchema,
    run: async ({ lists }) => ({ lists: await listLists(lists) }),
  }),
  tool({
    name: "get_list",
    title: "Get a list",
    description: "One list with its items, tags and attachments.",
    access: "read",
    input: getListToolSchema,
    run: async ({ lists }, { listId }) => shownList(await getList(lists, listId)),
  }),
  tool({
    name: "search",
    title: "Search",
    description:
      "Finds lists, items and tags whose name, or item notes, contain the text, ignoring case. At least 3 characters; more is true when there are more matches than shown.",
    access: "read",
    input: searchToolSchema,
    run: async ({ lists }, { query }) => {
      const { results, more } = await search(lists, query);
      return {
        results: results.map((result) =>
          result.match === "item" ? { ...result, item: withoutAttribution(result.item) } : result,
        ),
        more,
      };
    },
  }),
  tool({
    name: "create_list",
    title: "Create a list",
    description:
      "Makes a list with its name, kind, icon, color, tags and items in one call. An item's tag names one of the tags, or adds it.",
    access: "add",
    input: createListToolSchema,
    run: async ({ lists }, input) => {
      const tags: Tag[] = distinctNames([
        ...input.tags,
        ...input.items.flatMap((item) => (item.tag === undefined ? [] : [item.tag])),
      ]).map((name) => ({ id: lists.newId(), name }));
      const tagId = (name: string) => tagIdNamed(tags)(name) ?? null;
      const created = await createListWithItems(
        lists,
        {
          id: lists.newId(),
          name: input.name,
          kind: input.kind,
          icon: input.icon ?? lists.rules.newListDefaults.icon,
          color: input.color,
        },
        input.items.map((item): NewItem => withoutTagName(item, tagId)),
        tags,
      );
      return shownList(created);
    },
  }),
  tool({
    name: "add_items",
    title: "Add items",
    description:
      "Adds items to the end of a list. In a multi list each item can name its kind; otherwise it takes the list's kind.",
    access: "add",
    input: addItemsToolSchema,
    run: async ({ lists, rooms }, { listId, items }) => {
      const tagId = await tagIdsNamed(
        lists,
        listId,
        items.flatMap((item) => (item.tag === undefined ? [] : [item.tag])),
      );
      const added = await addItems(
        lists,
        listId,
        items.map((item): NewItem => withoutTagName(item, tagId)),
      );
      rooms.changed(listId);
      return { items: added.map(withoutAttribution) };
    },
  }),
  tool({
    name: "update_item",
    title: "Change an item",
    description:
      "Renames an item or changes its notes, link, tag, count, step, amount or kanban stage. Use toggle_item to tick it.",
    access: "overwrite",
    input: updateItemToolSchema,
    run: async ({ lists, rooms }, { listId, itemId, tag, ...changes }) => {
      const { version } = itemIn(await getList(lists, listId), itemId);
      const tagId =
        tag === undefined || tag === null ? tag : (await tagIdsNamed(lists, listId, [tag]))(tag);
      const item = await updateItem(lists, listId, itemId, {
        ...changes,
        ...(tagId === undefined ? {} : { tagId }),
        version,
      });
      rooms.changed(listId);
      return { item: withoutAttribution(item) };
    },
  }),
  tool({
    name: "toggle_item",
    title: "Tick or reopen an item",
    description: "Ticks an item, or reopens it. A kanban item moves to done, or back to todo.",
    access: "overwrite",
    input: toggleItemToolSchema,
    run: async ({ lists, rooms }, { listId, itemId, done }) => {
      itemIn(await getList(lists, listId), itemId);
      const detail = await bulkChangeItems(lists, listId, {
        action: done ? "complete" : "reopen",
        itemIds: [itemId],
      });
      rooms.changed(listId);
      return { item: withoutAttribution(itemIn(detail, itemId)) };
    },
  }),
  tool({
    name: "create_attachment_upload_link",
    title: "Attach a file",
    description:
      "Makes a link to upload one file to an item. Send the file's bytes with HTTP PUT to uploadUrl, with the headers given, within 10 minutes. The link works once.",
    access: "add",
    input: createUploadLinkToolSchema,
    run: async ({ attachments, assistants, assistant }, input) => {
      await ensureUploadFits(attachments, input.listId, input.itemId, input.size);
      return createUploadLink(assistants, assistant, {
        listId: input.listId,
        itemId: input.itemId,
        name: input.filename,
        type: input.contentType,
        size: input.size,
      });
    },
  }),
];
