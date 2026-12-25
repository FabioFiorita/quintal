import { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { clientHooks } from "./hooks.ts";

const reader = { list: async (id: string) => `list ${id}` };

test("a query reads through the client with the values its key was made from", async () => {
  const { query } = clientHooks(() => reader);
  const [listQueryOptions] = query(
    (id: string) => ["product", "lists", id],
    (client, _signal, id) => client.list(id),
    { retry: false },
  );
  const options = listQueryOptions(reader, "a");
  expect(options).toMatchObject({ queryKey: ["product", "lists", "a"], retry: false });
  expect(await new QueryClient().query(options)).toBe("list a");
});
