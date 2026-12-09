import { twoFactorHooks } from "@quintal/auth/client";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const { useVerifyTwoFactor, useSetUpTwoFactor, useConfirmTwoFactor, useTurnOffTwoFactor } =
  twoFactorHooks(useCapshugClient, accountScope);
