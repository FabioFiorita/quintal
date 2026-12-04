import type { ApiError } from "@capshug/contracts";

export class CapshugApiError extends Error {
  readonly status: number;
  readonly body: ApiError;

  constructor(status: number, body: ApiError) {
    super(`Capshug API returned HTTP ${status}: ${body.error}`);
    this.name = "CapshugApiError";
    this.status = status;
    this.body = body;
  }
}

export class CapshugContractError extends Error {
  readonly status: number;

  constructor(status: number, cause: unknown) {
    super(`Capshug API response does not match the contract (HTTP ${status})`, { cause });
    this.name = "CapshugContractError";
    this.status = status;
  }
}

export function endsSession(error: unknown) {
  return (
    error instanceof CapshugApiError && error.status === 401 && error.body.error === "not_signed_in"
  );
}
