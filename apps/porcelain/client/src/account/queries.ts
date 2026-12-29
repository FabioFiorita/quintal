import { clientHooks } from "@quintal/api/client";
import { accountHooks } from "@quintal/auth/client";
import { mutationOptions, QueryClient, useQuery } from "@tanstack/react-query";
import { createContext, use } from "react";
import { refusedWith, type PorcelainAccountClient } from "./client.ts";

const prefix = "porcelain";

const AccountContext = createContext<PorcelainAccountClient | undefined>(undefined);

export const AccountClientProvider = AccountContext.Provider;

function useAccountClient() {
  const client = use(AccountContext);
  if (!client) throw new Error("Wrap the app in AccountClientProvider.");
  return client;
}

const { query, change } = clientHooks(useAccountClient);

export const {
  sessionQueryOptions,
  useSession,
  useSignIn,
  useSignUp,
  useVerifyTwoFactor,
  useSignOut,
  useSignOutOtherDevices,
  useRequestPasswordReset,
} = accountHooks(useAccountClient, prefix);

export const [computersQueryOptions] = query([prefix, "computers"], (client) => client.computers());

export const useComputers = () =>
  useQuery({ ...computersQueryOptions(useAccountClient()), refetchInterval: 5000 });

export const [, useLinkRequest] = query(
  (code: string) => [prefix, "link", code],
  (client, _signal, code) => client.linkRequest(code),
  { staleTime: Infinity },
);

export const useApproveLink = change((client) =>
  mutationOptions({
    mutationFn: (code: string) => client.approveLink(code),
    onSuccess: async (_nothing, _code, _result, { client: queries }) =>
      queries.invalidateQueries({ queryKey: [prefix, "computers"] }),
  }),
);

export const useOpenComputer = change((client) =>
  mutationOptions({ mutationFn: (computerId: string) => client.openComputer(computerId) }),
);

export const useRemoveComputer = change((client) =>
  mutationOptions({
    mutationFn: (computerId: string) => client.removeComputer(computerId),
    onSettled: async (_nothing, _error, _id, _result, { client: queries }) =>
      queries.invalidateQueries({ queryKey: [prefix, "computers"] }),
  }),
);

export const createAccountQueries = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failures, error) =>
          failures < 2 && !refusedWith(error, "not_signed_in", "not_found"),
      },
    },
  });
