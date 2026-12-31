import type { OfflineQueries } from "@quintal/api/client";
import { appClient, type AccountClient, type ClientApp } from "@quintal/auth/client";
import { subscriptionSchema } from "../contracts/schemas.ts";
import { subscriptionHooks, type SubscriptionClient } from "./hooks.ts";

export interface ProductClient extends AccountClient, SubscriptionClient {
  readonly newId: () => string;
}

export function productClient<
  Client extends ProductClient,
  Refusal extends { readonly error: string },
>() {
  return function clientOf<const Name extends string, const Queries extends OfflineQueries>({
    offlineQueries,
    ...product
  }: ClientApp<Name, Queries>) {
    const app = appClient<Client, Refusal>()({
      ...product,
      offlineQueries: { ...offlineQueries, subscription: { all: subscriptionSchema } },
    });
    return {
      ...app,
      useNewId: () => app.useClient().newId,
      ...subscriptionHooks(app.useClient, app.prefix),
    };
  };
}
