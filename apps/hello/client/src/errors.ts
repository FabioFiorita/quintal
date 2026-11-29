import type { InvalidGreeting } from "@hello/contracts";

export class HelloApiError extends Error {
  readonly status: number;
  readonly body: InvalidGreeting;

  constructor(status: number, body: InvalidGreeting) {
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
