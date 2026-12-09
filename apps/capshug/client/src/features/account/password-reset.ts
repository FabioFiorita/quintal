import { passwordResetHooks } from "@quintal/auth/client";
import { useCapshugClient } from "../../provider.ts";

export const { useRequestPasswordReset, useResetPassword } = passwordResetHooks(useCapshugClient);
