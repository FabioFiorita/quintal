import type { AiErrorCode } from "../contracts/codes.pure.ts";

export class AiError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, options?: ErrorOptions) {
    super(code, options);
    this.name = "AiError";
    this.code = code;
  }
}

export class ClaudeOutOfCredit extends AiError {
  constructor(options?: ErrorOptions) {
    super("ai_failed", options);
    this.name = "ClaudeOutOfCredit";
  }
}
