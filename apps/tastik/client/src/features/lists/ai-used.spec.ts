import { expect, test } from "vitest";
import { aiFeatureUsed } from "./ai-used.ts";
import { addItemChange, aiReading, newListChange, smartAddChange } from "./keys.ts";

test("each answer from AI counts for its feature, whichever screen asked, and nothing else counts", () => {
  const counted = [
    smartAddChange,
    aiReading.previewItems,
    aiReading.organize,
    aiReading.listChat,
    addItemChange,
    newListChange,
  ].map(({ mutationKey }) => aiFeatureUsed(mutationKey));
  expect(counted).toEqual([
    "smart_add",
    "smart_add",
    "organize",
    "list_chat",
    undefined,
    undefined,
  ]);
  expect(aiFeatureUsed(undefined)).toBeUndefined();
});
