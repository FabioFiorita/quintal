import { afterEach, beforeEach, expect, test, vi } from "vitest";

beforeEach(() => {
  vi.stubGlobal("window", globalThis);
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a screen left open asks for a new portal link before the old one expires", async () => {
  const { QueryClient, QueryObserver } = await import("@tanstack/react-query");
  const { subscriptionManagementQueryOptions } = await import("./subscription.ts");
  let links = 0;
  const read = () => {
    links += 1;
    return Promise.resolve({
      store: "web" as const,
      renews: true,
      url: `https://portal.revenuecat.local/${links}`,
      plan: "yearly" as const,
      trial: false,
    });
  };
  const queryClient = new QueryClient();
  const observer = new QueryObserver(
    queryClient,
    subscriptionManagementQueryOptions(read, "product"),
  );
  let url: string | null | undefined;
  const stop = observer.subscribe((result) => {
    url = result.data?.url;
  });

  await vi.advanceTimersByTimeAsync(0);
  expect(url).toBe("https://portal.revenuecat.local/1");

  await vi.advanceTimersByTimeAsync(5 * 60_000 - 1);
  expect(url).not.toBe("https://portal.revenuecat.local/1");

  stop();
  queryClient.clear();
});
