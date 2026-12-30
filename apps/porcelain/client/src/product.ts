import type { cloudErrorSchema, daemonErrorSchema } from "@porcelain/contracts";
import { clientHooks, productErrors } from "@quintal/api/client";
import type { AccountFailureCode } from "@quintal/auth/client";
import { createContext, use } from "react";
import type { z } from "zod";
import type { PorcelainClient } from "./client.ts";

type Refusal =
  | z.infer<typeof daemonErrorSchema>
  | z.infer<typeof cloudErrorSchema>
  | { error: AccountFailureCode };

export const { ApiError, ContractError, refusal, refusedWith } =
  productErrors<Refusal>("Porcelain");

export const prefix = "porcelain";

const ClientContext = createContext<PorcelainClient | undefined>(undefined);

export const PorcelainClientProvider = ClientContext.Provider;

export function usePorcelainClient() {
  const client = use(ClientContext);
  if (!client) throw new Error("Wrap the app in PorcelainClientProvider.");
  return client;
}

export const { query, change } = clientHooks(usePorcelainClient);
