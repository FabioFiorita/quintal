import { mutationOptions } from "@tanstack/react-query";
import type { ChangePassword } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

export function changePasswordMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: ChangePassword) => account.changePassword(input),
  });
}
