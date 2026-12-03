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
