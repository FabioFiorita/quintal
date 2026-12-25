import {
  clientHooks,
  offlineClient,
  productErrors,
  type OfflineQueries,
  type QueuedChange,
} from "@quintal/api/client";
import {
  accountHooks,
  checkSession,
  endSession,
  type AccountClient,
  type AccountProduct,
} from "@quintal/auth/client";
import { sessionSchema } from "@quintal/auth/contracts";
import { createContext, createElement, useContext, type ReactNode } from "react";
import { subscriptionSchema } from "../contracts/schemas.ts";
import { subscriptionHooks, type SubscriptionClient } from "./hooks.ts";

export interface ProductClient extends AccountClient, SubscriptionClient {
  readonly newId: () => string;
}

export interface ClientProduct<Name extends string, Queries extends OfflineQueries> {
  readonly name: Name;
  readonly appPath: "" | `/${string}`;
  readonly offlineQueries: Queries;
}

export function productClient<
  Client extends ProductClient,
  Refusal extends { readonly error: string },
>() {
  return function clientOf<const Name extends string, const Queries extends OfflineQueries>({
    name,
    appPath,
    offlineQueries,
  }: ClientProduct<Name, Queries>) {
    const prefix = name.toLowerCase() as Lowercase<Name>;
    const errors = productErrors<Refusal>(name);
    const ClientContext = createContext<Client | null>(null);

    function ClientProvider({ client, children }: { client: Client; children: ReactNode }) {
      return createElement(ClientContext.Provider, { value: client }, children);
    }

    function useClient() {
      const client = useContext(ClientContext);
      if (!client) throw new Error(`Wrap ${name} hooks in a ${name}ClientProvider.`);
      return client;
    }

    const failures = {
      refused: (status: number, body: { readonly error: string }) =>
        new errors.ApiError(status, body as Refusal),
      malformed: (status: number, cause: unknown) => new errors.ContractError(status, cause),
    };
    const accountProduct: AccountProduct = {
      name,
      resetPasswordPath: `${appPath}/reset-password`,
      afterVerificationPath: `${appPath}/`,
      failures,
    };
    const account = accountHooks(useClient, prefix);

    return {
      name,
      prefix,
      ...errors,
      ...clientHooks<Client, readonly [Lowercase<Name>, keyof Queries & string, ...unknown[]]>(
        useClient,
      ),
      ClientProvider,
      useClient,
      useNewId: () => useClient().newId,
      failures,
      accountProduct,
      ...account,
      ...subscriptionHooks(useClient, prefix),
      offline: (queuedChanges: readonly QueuedChange<Client>[]) =>
        offlineClient<Client>({
          prefix,
          queries: {
            ...offlineQueries,
            session: { all: sessionSchema.nullable() },
            subscription: { all: subscriptionSchema },
          },
          queuedChanges,
          sessionKey: account.sessionKey,
          endSession: (queryClient) => endSession(queryClient, prefix),
          checkSession: (queryClient, client) => checkSession(queryClient, client, prefix),
          offlineError: () => new errors.OfflineError(),
        }),
    };
  };
}
