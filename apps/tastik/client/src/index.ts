export type { TastikClient } from "./client.ts";
export { TastikApiError, TastikContractError } from "./errors.ts";
export { createTastikClient } from "./features/lists/adapters/http.ts";
export {
  createItemMutationOptions,
  useCreateItem,
  type CreateItemVariables,
} from "./features/lists/create-item.ts";
export { createListMutationOptions, useCreateList } from "./features/lists/create-list.ts";
export {
  deleteItemMutationOptions,
  useDeleteItem,
  type DeleteItemVariables,
} from "./features/lists/delete-item.ts";
export { deleteListMutationOptions, useDeleteList } from "./features/lists/delete-list.ts";
export { isDone, listTotal } from "./features/lists/items.ts";
export { listQueryOptions, useList } from "./features/lists/list.ts";
export { listsQueryOptions, useLists } from "./features/lists/lists.ts";
export {
  moveItemMutationOptions,
  useMoveItem,
  type MoveItemVariables,
} from "./features/lists/move-item.ts";
export {
  updateItemMutationOptions,
  useUpdateItem,
  type UpdateItemVariables,
} from "./features/lists/update-item.ts";
export {
  updateListMutationOptions,
  useUpdateList,
  type UpdateListVariables,
} from "./features/lists/update-list.ts";
export { TastikClientProvider, useTastikClient } from "./provider.ts";
