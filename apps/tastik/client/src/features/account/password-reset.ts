import { passwordResetHooks } from "@quintal/auth/client";
import { useTastikClient } from "../../provider.ts";

export const { useRequestPasswordReset, useResetPassword } = passwordResetHooks(useTastikClient);
