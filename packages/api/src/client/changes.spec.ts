import { QueryClient } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { changesSending, refreshAfterLastChange } from "./changes.ts";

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
