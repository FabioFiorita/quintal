import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import {
  changeCachedQuery,
  changesSending,
  endCachedChanges,
  refreshAfterLastChange,
  restoreCachedQuery,
  retryTransient,
  settleCachedQuery,
  startCachedChange,
} from "./changes.ts";
import { MalformedResponseError, RefusedError } from "./errors.ts";

afterEach(() => void vi.useRealTimers());

const changeKey = ["product", "change"] as const;

function held() {
  let release = () => {};
  const promise = new Promise<void>((done) => {
    release = done;
  });
  return { promise, release };
}

test("counts the changes still sending, for every resource or for one", async () => {
  const queryClient = new QueryClient();
  const refresh = vi.fn(async () => {});
  const first = held();
  const second = held();
  const send = (resourceId: string, wait: Promise<void>) =>
    queryClient
      .getMutationCache()
      .build(queryClient, {
        mutationKey: [...changeKey, "update"],
        mutationFn: () => wait,
        onSettled: () => refreshAfterLastChange(queryClient, changeKey, refresh),
      })
      .execute({ resourceId });
  const isFor = (resourceId: string) => (variables: unknown) =>
    (variables as { resourceId: string }).resourceId === resourceId;

  const sending = [send("a", first.promise), send("b", second.promise)];
  await vi.waitFor(() => expect(changesSending(queryClient, changeKey)).toBe(2));
  expect(changesSending(queryClient, changeKey, isFor("a"))).toBe(1);
  expect(changesSending(queryClient, changeKey, isFor("c"))).toBe(0);

  first.release();
  await sending[0];
  expect(changesSending(queryClient, changeKey, isFor("a"))).toBe(0);
  expect(refresh).not.toHaveBeenCalled();

  second.release();
  await sending[1];
  expect(changesSending(queryClient, changeKey)).toBe(0);
  expect(refresh).toHaveBeenCalledOnce();
});

test("writes a change's answer or rollback only while the same account is signed in", async () => {
  const queryClient = new QueryClient();
  const listsKey = ["product", "lists"] as const;
  queryClient.setQueryData(listsKey, ["Packing"]);

  const answered = startCachedChange(queryClient);
  settleCachedQuery(queryClient, listsKey, answered, ["Packing", "Trip"]);
  expect(queryClient.getQueryData(listsKey)).toEqual(["Packing", "Trip"]);

  const failed = await changeCachedQuery<string[]>(queryClient, listsKey, (lists) => [
    ...lists,
    "Camping",
  ]);
  expect(queryClient.getQueryData(listsKey)).toEqual(["Packing", "Trip", "Camping"]);
  restoreCachedQuery(queryClient, listsKey, failed);
  expect(queryClient.getQueryData(listsKey)).toEqual(["Packing", "Trip"]);

  const late = startCachedChange(queryClient);
  const lateRollback = await changeCachedQuery<string[]>(queryClient, listsKey, (lists) => lists);
  endCachedChanges(queryClient);
  queryClient.removeQueries({ queryKey: listsKey });
  settleCachedQuery(queryClient, listsKey, late, ["Someone's lists"]);
  restoreCachedQuery(queryClient, listsKey, lateRollback);
  settleCachedQuery(queryClient, listsKey, undefined, ["Restored after a restart"]);
  expect(queryClient.getQueryData(listsKey)).toBeUndefined();

  const next = startCachedChange(queryClient);
  settleCachedQuery(queryClient, listsKey, next, ["Next account"]);
  expect(queryClient.getQueryData(listsKey)).toEqual(["Next account"]);
});

test("a change stops loads of the data it changes and leaves loads under it running", async () => {
  const queryClient = new QueryClient();
  const listsKey = ["product", "lists"] as const;
  const listKey = [...listsKey, "groceries"] as const;
  queryClient.setQueryData(listsKey, ["Packing"]);
  const lists = held();
  const list = held();
  const loads = Promise.allSettled([
    queryClient.fetchQuery({
      queryKey: listsKey,
      queryFn: () => lists.promise.then(() => ["Old"]),
    }),
    queryClient.fetchQuery({
      queryKey: listKey,
      queryFn: () => list.promise.then(() => "Groceries"),
    }),
  ]);
  await changeCachedQuery<string[]>(queryClient, listsKey, (names) => [...names, "Trip"]);
  lists.release();
  list.release();
  expect((await loads)[1]).toEqual({ status: "fulfilled", value: "Groceries" });
  expect(queryClient.getQueryData(listsKey)).toEqual(["Packing", "Trip"]);
});

function queueOf(queryClient: QueryClient) {
  return (send: () => Promise<string>) =>
    queryClient
      .getMutationCache()
      .build(queryClient, {
        mutationFn: send,
        scope: { id: "product-change" },
        retry: retryTransient,
      })
      .execute(undefined);
}

const refusal = (status: number) => new RefusedError("Product", status, { error: "refused" });
const crash = new MalformedResponseError("Product", 500, new SyntaxError("Not JSON"));
const minutes = 60_000;

test.each([
  ["its own answer", refusal(500)],
  ["a page that isn't JSON", crash],
])(
  "a change that always crashes the server, with %s, is dropped and the next one arrives",
  async (_answer, error) => {
    vi.useFakeTimers();
    const queue = queueOf(new QueryClient());
    const crashes = vi.fn(() => Promise.reject(error));
    const first = expect(queue(crashes)).rejects.toBe(error);
    const second = queue(async () => "saved");
    await vi.advanceTimersByTimeAsync(4 * minutes);
    await first;
    expect(crashes).toHaveBeenCalledTimes(10);
    await expect(second).resolves.toBe("saved");
  },
);

test.each([
  ["no connection", new TypeError("Failed to fetch")],
  ["too many requests", refusal(429)],
  ["a server being replaced", new MalformedResponseError("Product", 503, new SyntaxError())],
])("a change survives an hour of %s, then one crash", async (_reason, error) => {
  vi.useFakeTimers();
  const queue = queueOf(new QueryClient());
  let answer: () => Promise<string> = () => Promise.reject(error);
  const change = queue(() => answer());
  await vi.advanceTimersByTimeAsync(60 * minutes);
  answer = () => {
    answer = async () => "saved";
    return Promise.reject(crash);
  };
  await vi.advanceTimersByTimeAsync(2 * minutes);
  await expect(change).resolves.toBe("saved");
});

test("a refused change is dropped at once", async () => {
  const send = vi.fn(() => Promise.reject(refusal(409)));
  await expect(queueOf(new QueryClient())(send)).rejects.toMatchObject({ status: 409 });
  expect(send).toHaveBeenCalledOnce();
});
