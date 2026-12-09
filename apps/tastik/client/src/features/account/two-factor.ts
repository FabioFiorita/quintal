import { twoFactorHooks } from "@quintal/auth/client";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export const { useVerifyTwoFactor, useSetUpTwoFactor, useConfirmTwoFactor, useTurnOffTwoFactor } =
  twoFactorHooks(useTastikClient, accountScope);
