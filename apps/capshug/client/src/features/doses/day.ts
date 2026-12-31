import { capshug } from "../../product.ts";
import { dayKey } from "../../keys.ts";

export const [dayQueryOptions, useDay] = capshug.query(dayKey, (client, signal, date) =>
  client.day(date, signal),
);
