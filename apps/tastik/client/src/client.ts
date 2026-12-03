import type {
  CreateItem,
  SendSignInCode,
  Session,
  SignIn,
  Subscription,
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
  readonly newId: () => string;
  listLists(signal?: AbortSignal): Promise<Lists>;
  getList(listId: string, signal?: AbortSignal): Promise<ListDetail>;
  createList(input: CreateList): Promise<List>;
  updateList(listId: string, input: UpdateList): Promise<List>;
  deleteList(listId: string): Promise<void>;
  createItem(listId: string, input: CreateItem): Promise<Item>;
  updateItem(listId: string, itemId: string, input: UpdateItem): Promise<Item>;
  moveItem(listId: string, itemId: string, input: MoveItem): Promise<ListDetail>;
  deleteItem(listId: string, itemId: string): Promise<void>;
  sendSignInCode(input: SendSignInCode): Promise<void>;
  signIn(input: SignIn): Promise<Session>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  session(signal?: AbortSignal): Promise<Session | null>;
  subscription(signal?: AbortSignal): Promise<Subscription>;
}
