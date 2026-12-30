import { httpAccount, accountFetch, type AccountProduct } from "@quintal/auth/client";
import { openSandbox } from "@quintal/auth/sandbox/client";
import { vi } from "vitest";
import type { ProductClient } from "./product.ts";

export async function testSession({
  host,
  fetch: send,
  product,
  active = false,
}: {
  host: string;
  fetch?: typeof fetch;
  product: AccountProduct;
  active?: boolean;
}) {
  const { client: account } = await openSandbox({
    host,
    fetch: send,
    connect: ({ fetch: reach, session }) =>
      httpAccount({
        baseUrl: host,
        fetch: accountFetch({ fetch: reach, session }),
        session,
        product,
      }),
  });
  const client: ProductClient = {
    ...account,
    newId: () => String(Math.random()),
    subscription: vi.fn<ProductClient["subscription"]>(),
    subscriptionManagement: async () => ({
      store: null,
      renews: false,
      url: null,
      plan: null,
      trial: false,
    }),
  };
  const answerSubscribed = (subscribed: boolean) =>
    vi.mocked(client.subscription).mockResolvedValue({ active: subscribed, expiresAt: null });
  answerSubscribed(active);
  return { client, subscribe: () => void answerSubscribed(true) };
}
