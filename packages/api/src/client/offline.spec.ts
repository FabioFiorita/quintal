import { expect, test } from "vitest";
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
