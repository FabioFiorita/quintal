import { tastik } from "../../product.ts";
import { connectedAssistantsKey } from "./keys.ts";

export const [, useConnectedAssistants] = tastik.query(connectedAssistantsKey, (client, signal) =>
  client.listAssistants(signal),
);
