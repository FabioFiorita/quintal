import { accountHooks } from "@quintal/auth/client";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const account = accountHooks(useTastikClient, accountScope);

export const {
  changeNameMutationOptions,
  deleteAccountMutationOptions,
  sessionKey,
  sessionQueryOptions,
  signOutMutationOptions,
} = account;
