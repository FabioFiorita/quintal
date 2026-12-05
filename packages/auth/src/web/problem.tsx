import type { AccountFailure } from "../client/screen-product.ts";
import { emailErrorCodes } from "../contracts/schemas.ts";

export function failsOnEmail(failure: AccountFailure | undefined) {
  return emailErrorCodes.some((code) => code === failure?.code);
}

export function FormProblem({ message }: { message: string | undefined }) {
  if (message === undefined) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}
