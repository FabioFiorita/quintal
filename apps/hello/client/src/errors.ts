import type { ApiError } from "@hello/contracts";

export class HelloApiError extends Error {
  readonly status: number;
  readonly body: ApiError;

  constructor(status: number, body: ApiError) {
    super(`Hello API returned HTTP ${status}: ${body.error}`);
    this.name = "HelloApiError";
    this.status = status;
    this.body = body;
  }
}

export class HelloContractError extends Error {
  readonly status: number;

  constructor(status: number, cause: unknown) {
    super(`Hello API response does not match the contract (HTTP ${status})`, { cause });
    this.name = "HelloContractError";
    this.status = status;
  }
}
