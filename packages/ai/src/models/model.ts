import type { z } from "zod";
import type { AiImage } from "../contracts/schemas.ts";

export interface AiRequest<Output> {
  schema: z.ZodType<Output, Output>;
  instructions: string;
  prompt: string;
  images?: readonly AiImage[];
  maxAnswerTokens?: number;
}

export interface AiModel {
  generate<Output>(request: AiRequest<Output>): Promise<Output>;
}
