import { changePasswordMutationOptions as options } from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export function changePasswordMutationOptions(client: TastikClient) {
  return options(client);
}

export function useChangePassword() {
  return useMutation(changePasswordMutationOptions(useTastikClient()));
}
