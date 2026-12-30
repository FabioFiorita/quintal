import { capshug } from "../../product.ts";
import { historyKey } from "../../keys.ts";

export const [historyQueryOptions, useHistory] = capshug.query(historyKey, (client, signal, date) =>
  client.history(date, signal),
);
