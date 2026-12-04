import type { ApiError } from "@tastik/contracts";

export class TastikApiError extends Error {
  readonly status: number;
  readonly body: ApiError;

  constructor(status: number, body: ApiError) {
    super(`Tastik API returned HTTP ${status}: ${body.error}`);
    this.name = "TastikApiError";
    this.status = status;
    this.body = body;
  }
}

export class TastikContractError extends Error {
  readonly status: number;

  constructor(status: number, cause: unknown) {
    super(`Tastik API response does not match the contract (HTTP ${status})`, { cause });
    this.name = "TastikContractError";
    this.status = status;
  }
}

export class TastikOfflineError extends Error {
  constructor() {
    super("This change needs a connection to Tastik.");
    this.name = "TastikOfflineError";
  }
}

export function isTransient(error: unknown) {
  if (error instanceof TastikApiError) return error.status === 429 || error.status >= 500;
  return !(error instanceof TastikContractError || error instanceof TastikOfflineError);
}

export function endsSession(error: unknown) {
  return (
    error instanceof TastikApiError && error.status === 401 && error.body.error === "not_signed_in"
  );
}
