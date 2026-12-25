import { CodedError } from "@quintal/api/contracts/rules";
import type { AiErrorCode } from "../contracts/codes.pure.ts";

const statusFor: Record<AiErrorCode, 429 | 503> = {
  ai_limit_reached: 429,
  ai_failed: 503,
};

export class AiError extends CodedError<AiErrorCode> {
  override name = "AiError";
  readonly status = statusFor[this.code];
  override readonly isReported = this.code === "ai_failed";
}

export class ClaudeOutOfCredit extends AiError {
  override name = "ClaudeOutOfCredit";

  constructor(options?: ErrorOptions) {
    super("ai_failed", options);
  }
}
