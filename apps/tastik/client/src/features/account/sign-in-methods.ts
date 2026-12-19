import { signInMethodsHooks } from "@quintal/auth/client";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const { useAddSignInMethod, useAddSignInMethodLink, useSignInMethods } = signInMethodsHooks(
  useTastikClient,
  accountScope,
);
