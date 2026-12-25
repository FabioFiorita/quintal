import { expect, test, vi } from "vitest";
import { RefusedError } from "./errors.ts";
import { offlineClient } from "./offline.ts";

const { createQueryClient } = offlineClient({
  prefix: "example",
  queries: {},
  queuedChanges: [],
  sessionKey: ["example", "session"],
  endSession: () => {},
  checkSession: async () => undefined,
  offlineError: () => new Error("offline"),
});

test("loading tries again quietly when the connection fails, and never when the server refuses", async () => {
  const queryClient = createQueryClient(undefined);
  const load = (queryFn: () => Promise<string>) =>
    queryClient.query({ queryKey: ["example", queryFn], queryFn, retryDelay: 0 });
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
