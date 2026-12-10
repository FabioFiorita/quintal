import type { z } from "zod";
import { type AiErrorCode } from "../contracts/codes.pure.ts";
import type { AiImage } from "../contracts/schemas.ts";

export class AiError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, options?: ErrorOptions) {
    super(code, options);
    this.name = "AiError";
    this.code = code;
  }
}

export interface AiRequest<Output> {
  schema: z.ZodType<Output, Output>;
  instructions: string;
  prompt: string;
  images?: readonly AiImage[];
}

export interface AiModel {
  generate<Output>(request: AiRequest<Output>): Promise<Output>;
}
