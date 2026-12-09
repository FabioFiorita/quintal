import { changePasswordMutationOptions as options } from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";

export function changePasswordMutationOptions(client: CapshugClient) {
  return options(client);
}

export function useChangePassword() {
  return useMutation(changePasswordMutationOptions(useCapshugClient()));
}
