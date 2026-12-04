import type { AccountProduct } from "@quintal/auth/client";
import { TastikApiError, TastikContractError } from "../../errors.ts";

export const tastikAccount: AccountProduct = {
  name: "Tastik",
  resetPasswordPath: "/app/reset-password",
  afterVerificationPath: "/app/",
  failures: {
    refused: (status, code) => new TastikApiError(status, { error: code }),
    malformed: (status, cause) => new TastikContractError(status, cause),
  },
};
