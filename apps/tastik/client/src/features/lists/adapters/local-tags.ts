import { createTagSchema, renameTagSchema, tagSchema, v4FreeLimits } from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { checked, fail, parse } from "./local-answers.ts";
import type { LocalSession } from "./local-session.ts";
import { replaceList, requireTag, sameName } from "./local-world.ts";

export function localTags({
  world,
  subscription,
  limits,
  changeList,
  now,
}: LocalSession): Pick<TastikClient, "createTag" | "renameTag" | "deleteTag"> {
  return {
    createTag: (listId, input) =>
      changeList("createTag", listId, "edit", (me, list) => {
        const { id, name } = parse(createTagSchema, input);
        const replayed = list.tags.find((tag) => tag.id === id);
        if (replayed) return checked(tagSchema, replayed);
        const free = list.owner === me.id && !subscription.active();
        if (free && list.tags.length >= v4FreeLimits.tags) fail(402, "subscription_required");
        if (world.lists.some((entry) => entry.tags.some((tag) => tag.id === id))) {
          fail(409, "id_taken");
        }
        if (list.tags.some((tag) => sameName(tag.name, name))) fail(409, "tag_name_taken");
        if (list.tags.length >= limits.tagsPerList) fail(409, "tag_limit_reached");
        const tag = { id, name };
        replaceList(world, { ...list, updatedAt: now(), tags: [...list.tags, tag] });
        return checked(tagSchema, tag);
      }),
    renameTag: (listId, tagId, input) =>
      changeList("renameTag", listId, "edit", (_me, list) => {
        const { name } = parse(renameTagSchema, input);
        requireTag(list, tagId);
        if (list.tags.some((tag) => tag.id !== tagId && sameName(tag.name, name))) {
          fail(409, "tag_name_taken");
        }
        const tag = { id: tagId, name };
        replaceList(world, {
          ...list,
          updatedAt: now(),
          tags: list.tags.map((entry) => (entry.id === tagId ? tag : entry)),
        });
        return checked(tagSchema, tag);
      }),
    deleteTag: (listId, tagId) =>
      changeList("deleteTag", listId, "reduce", (_me, list) => {
        requireTag(list, tagId);
        const updatedAt = now();
        replaceList(world, {
          ...list,
          updatedAt,
          tags: list.tags.filter((tag) => tag.id !== tagId),
          records: list.records.map((record) =>
            record.tagId === tagId ? { ...record, tagId: null, updatedAt } : record,
          ),
        });
      }),
  };
}
