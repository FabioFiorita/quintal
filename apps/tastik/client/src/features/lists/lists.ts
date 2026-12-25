import { tastik } from "../../product.ts";
import { listsKey } from "./keys.ts";

export const [listsQueryOptions, useLists] = tastik.query(listsKey, (client, signal) =>
  client.listLists(signal),
);
