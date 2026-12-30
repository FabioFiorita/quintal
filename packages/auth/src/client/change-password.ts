import { changeOptions, inNoLine, refreshesNothing } from "@quintal/api/client";
import type { ChangePassword } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

export function changePasswordMutationOptions(account: AccountClient) {
  return changeOptions({
    ...inNoLine,
    ...refreshesNothing,
    mutationFn: (input: ChangePassword) => account.changePassword(input),
  });
}
