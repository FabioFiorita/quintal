import type {
  CreateItem,
  CreateList,
  Item,
  List,
  ListDetail,
  Lists,
  MoveItem,
  UpdateItem,
  UpdateList,
} from "@tastik/contracts";

export interface TastikClient {
  listLists(signal?: AbortSignal): Promise<Lists>;
  getList(listId: string, signal?: AbortSignal): Promise<ListDetail>;
  createList(input: CreateList): Promise<List>;
  updateList(listId: string, input: UpdateList): Promise<List>;
  deleteList(listId: string): Promise<void>;
  createItem(listId: string, input: CreateItem): Promise<Item>;
  updateItem(listId: string, itemId: string, input: UpdateItem): Promise<Item>;
  moveItem(listId: string, itemId: string, input: MoveItem): Promise<ListDetail>;
  deleteItem(listId: string, itemId: string): Promise<void>;
}
