import type { z } from "zod";
import type { AiImage } from "../contracts/schemas.ts";
import { withinMonthlyLimit, type AiAllowance } from "./domain.ts";

export interface AiRequest<Output> {
  schema: z.ZodType<Output, Output>;
  instructions: string;
  prompt: string;
  images?: readonly AiImage[];
}

export interface AiModel {
  generate<Output>(request: AiRequest<Output>): Promise<Output>;
}

export interface AiContext extends AiAllowance {
  model: AiModel;
}

export function generateForAccount<Output>(
  context: AiContext,
  accountId: string,
  request: AiRequest<Output>,
) {
  return withinMonthlyLimit(context, accountId, () => context.model.generate(request));
}
