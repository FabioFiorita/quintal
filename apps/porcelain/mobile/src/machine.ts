import { createPorcelainClient, createPorcelainQueries } from "@porcelain/client";
import { fetch } from "expo/fetch";
import { connection, drafts, type Connection } from "./kept.ts";

export const queries = createPorcelainQueries();

export const clientFor = (found: Connection) => createPorcelainClient({ ...found, fetch });

export async function connectTo(found: Connection) {
  await clientFor(found).machine();
  await connection.save(found);
}

export async function forgetMachine() {
  await Promise.all([connection.forget(), drafts.forget()]);
  queries.clear();
}
