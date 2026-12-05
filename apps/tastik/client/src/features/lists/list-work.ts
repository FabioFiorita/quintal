import { hashKey, type MutationKey } from "@tanstack/react-query";
import {
  addItemChange,
  moveItemChange,
  newListChange,
  smartAddChange,
  updateItemChange,
} from "./keys.ts";

const listWork = new Set(
  [newListChange, addItemChange, smartAddChange, updateItemChange, moveItemChange].map(
    ({ mutationKey }) => hashKey(mutationKey),
  ),
);

export function isListWork(mutationKey: MutationKey | undefined) {
  return mutationKey !== undefined && listWork.has(hashKey(mutationKey));
}
