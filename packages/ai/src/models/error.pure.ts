import type { AiErrorCode } from "../contracts/codes.pure.ts";

export class AiError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, options?: ErrorOptions) {
    super(code, options);
    this.name = "AiError";
    this.code = code;
  }
}
