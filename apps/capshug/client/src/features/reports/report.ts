import { capshug } from "../../product.ts";
import { reportKey } from "../../keys.ts";

export const [reportQueryOptions, useReport] = capshug.query(reportKey, (client, signal, query) =>
  client.report(query, signal),
);
