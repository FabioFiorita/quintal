import { signInMethodsHooks } from "@quintal/auth/client";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const { useAddSignInMethod, useSignInMethods } = signInMethodsHooks(
  useCapshugClient,
  accountScope,
);
