import { accountHooks } from "@quintal/auth/client";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const account = accountHooks(useCapshugClient, accountScope);

export const { resendVerificationMutationOptions, sessionQueryOptions, signOutMutationOptions } =
  account;
