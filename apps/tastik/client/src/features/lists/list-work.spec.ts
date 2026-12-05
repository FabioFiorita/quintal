import { expect, test } from "vitest";
import { createLocalTastikClient } from "./adapters/local.ts";
import { bulkItemsMutationOptions } from "./bulk-items.ts";
import { createItemMutationOptions } from "./create-item.ts";
import { createListMutationOptions } from "./create-list.ts";
import { deleteItemMutationOptions } from "./delete-item.ts";
import { deleteListMutationOptions } from "./delete-list.ts";
import { describeListMutationOptions } from "./describe-list.ts";
import { duplicateListMutationOptions } from "./duplicate-list.ts";
import { updateListPreferencesMutationOptions } from "./list-preferences.ts";
import { isListWork } from "./list-work.ts";
import { moveItemMutationOptions } from "./move-item.ts";
import { updatePreferencesMutationOptions } from "./preferences.ts";
import { smartAddMutationOptions } from "./smart-add.ts";
import { createTagMutationOptions } from "./tags.ts";
import { updateItemMutationOptions } from "./update-item.ts";

const client = createLocalTastikClient();

test("making a list, adding items and ticking, counting or moving them is work on a list", () => {
  const work = [
    createListMutationOptions,
    describeListMutationOptions,
    createItemMutationOptions,
    smartAddMutationOptions,
    updateItemMutationOptions,
    moveItemMutationOptions,
  ].map((options) => isListWork(options(client).mutationKey));
  expect(work).toEqual([true, true, true, true, true, true]);
});

test("deleting, tagging, duplicating and view settings aren't", () => {
  const other = [
    deleteItemMutationOptions,
    deleteListMutationOptions,
    bulkItemsMutationOptions,
    createTagMutationOptions,
    duplicateListMutationOptions,
    updateListPreferencesMutationOptions,
    updatePreferencesMutationOptions,
  ].map((options) => isListWork(options(client).mutationKey));
  expect(other).toEqual([false, false, false, false, false, false, false]);
  expect(isListWork(undefined)).toBe(false);
});
