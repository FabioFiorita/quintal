import { expect, test, vi } from "vitest";
import { z } from "zod";
import { createOfflineQueryClient, type OfflineProduct } from "./offline.ts";

const send = { mutationKey: ["example", "send"], mutationFn: async () => "sent" };

const product: OfflineProduct = {
  account: { sessionKey: ["example", "session"], sessionSchema: z.null(), endSession: () => {} },
  storageKey: "example-offline",
  keptQuery: () => undefined,
  queuedChanges: [{ mutationKey: send.mutationKey, variables: z.string() }],
  offlineError: () => new Error("offline"),
};

const checkSession = async () => undefined;

test("a change kept on the phone knows how to send itself after a restart", async () => {
  const queryClient = createOfflineQueryClient(product, { checkSession, changes: [send] });
  const restored = queryClient.getMutationCache().build(queryClient, {
    mutationKey: ["example", "send"],
  });
  expect(await restored.execute(undefined)).toBe("sent");
  queryClient.clear();
});

test("refuses to start when nothing can send a change the product queues", () => {
  expect(() => createOfflineQueryClient(product, { checkSession, changes: [] })).toThrow(
    'Pass the options that send ["example","send"]',
  );
});

test("a change restored while another one is sending, and then refused, never escapes as an unhandled error", async () => {
  const unhandled = vi.fn();
  process.on("unhandledRejection", unhandled);
  const inOrder = { scope: { id: "example" } };
  const queryClient = createOfflineQueryClient(product, {
    checkSession,
    changes: [{ ...send, ...inOrder, mutationFn: () => Promise.reject(new Error("refused")) }],
  });
  const mutations = queryClient.getMutationCache();
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  const sending = mutations
    .build(queryClient, { mutationFn: () => held, ...inOrder })
    .execute(undefined);
  const restored = mutations.build(
    queryClient,
    { mutationKey: send.mutationKey, ...inOrder },
    {
      context: undefined,
      data: undefined,
      error: null,
      failureCount: 0,
      failureReason: null,
      isPaused: true,
      status: "pending",
      variables: "restored",
      submittedAt: 0,
    },
  );

  answer();
  await sending;
  await vi.waitFor(() => expect(restored.state.status).toBe("error"));
  await new Promise((resolve) => setImmediate(resolve));
  expect(unhandled).not.toHaveBeenCalled();
  process.off("unhandledRejection", unhandled);
  queryClient.clear();
});
