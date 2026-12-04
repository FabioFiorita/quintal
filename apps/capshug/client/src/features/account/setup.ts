import type { AccountProduct } from "@quintal/auth/client";
import { CapshugApiError, CapshugContractError } from "../../errors.ts";

export const capshugAccount: AccountProduct = {
  name: "Capshug",
  resetPasswordPath: "/reset-password",
  afterVerificationPath: "/",
  failures: {
    refused: (status, code) => new CapshugApiError(status, { error: code }),
    malformed: (status, cause) => new CapshugContractError(status, cause),
  },
};
