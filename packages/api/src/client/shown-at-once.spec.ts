import { inNoLine } from "./change.ts";
import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { removesRows, savesPreferences } from "./shown-at-once.ts";

const refused = new Error("The connection dropped.");

function open<Data>(key: readonly string[], data: Data) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(key, data);
  return {
    shown: () => queryClient.getQueryData<Data>(key),
    reloads: () => queryClient.getQueryState(key)?.isInvalidated,
    send: <Result, Variables, Context>(
      options: MutationOptions<Result, Error, Variables, Context>,
      variables: Variables,
    ) => queryClient.getMutationCache().build(queryClient, options).execute(variables),
  };
}

function answers<Data>() {
  const waiting: { settle: (data: Data) => void; refuse: (error: Error) => void }[] = [];
  const send = vi.fn(
    () => new Promise<Data>((settle, refuse) => void waiting.push({ settle, refuse })),
  );
  return { send, waiting };
}

test("a row leaves at once, comes back when the change fails, and the rows reload after the last change", async () => {
  const key = ["product", "devices"];
  const { shown, reloads, send } = open(key, [{ id: "phone" }, { id: "tablet" }, { id: "web" }]);
  const { send: signOut, waiting } = answers<void>();
  const options = removesRows({
    key,
    change: { mutationKey: ["product", "devices-change"], ...inNoLine },
    send: signOut,
    stays: ({ id }: { id: string }, removed: string) => id !== removed,
  });
  const first = send(options, "phone");
  await vi.waitFor(() => expect(shown()).toEqual([{ id: "tablet" }, { id: "web" }]));
  const second = send(options, "tablet");
  await vi.waitFor(() => expect(shown()).toEqual([{ id: "web" }]));

  await vi.waitFor(() => expect(waiting).toHaveLength(2));
  waiting[0]?.settle();
  await first;
  expect(reloads()).toBe(false);
  waiting[1]?.refuse(refused);
  await expect(second).rejects.toThrow(refused);
  expect(shown()).toEqual([{ id: "tablet" }, { id: "web" }]);
  expect(reloads()).toBe(true);
});

test("a preference shows at once, keeps the server's answer without loading again, and goes back on a failure", async () => {
  const key = ["product", "preferences"];
  const before = { alerts: true, sound: "bell" };
  const { shown, reloads, send } = open(key, before);
  const { send: save, waiting } = answers<typeof before>();
  const options = savesPreferences(key, save);
  const saving = send(options, { alerts: false });
  await vi.waitFor(() => expect(shown()).toEqual({ alerts: false, sound: "bell" }));
  waiting[0]?.settle({ alerts: false, sound: "chime" });
  await saving;
  expect(shown()).toEqual({ alerts: false, sound: "chime" });
  expect(reloads()).toBe(false);

  const failing = send(options, { alerts: true });
  await vi.waitFor(() => expect(waiting).toHaveLength(2));
  waiting[1]?.refuse(refused);
  await expect(failing).rejects.toThrow(refused);
  expect(shown()).toEqual({ alerts: false, sound: "chime" });
  expect(reloads()).toBe(true);
});
