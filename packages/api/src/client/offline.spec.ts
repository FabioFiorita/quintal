import { expect, test, vi } from "vitest";
import { z } from "zod";
import { RefusedError } from "./errors.ts";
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

test("loading tries again quietly when the connection fails, and never when the server refuses", async () => {
  const queryClient = createOfflineQueryClient(product, { checkSession, changes: [send] });
  const load = (queryFn: () => Promise<string>) =>
    queryClient.fetchQuery({ queryKey: ["example", queryFn], queryFn, retryDelay: 0 });
  const weak = vi.fn(() => Promise.resolve("loaded"));
  weak.mockRejectedValueOnce(new TypeError("Network request failed"));
  await expect(load(weak)).resolves.toBe("loaded");
  const refused = vi.fn(() =>
    Promise.reject(new RefusedError("Example", 404, { error: "not_found" })),
  );
  await expect(load(refused)).rejects.toThrow("not_found");
  expect(refused).toHaveBeenCalledOnce();
  queryClient.clear();
});
