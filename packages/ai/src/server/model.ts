import type { AiModel, AiRequest } from "../models/model.ts";
import { withinMonthlyLimit, type AiAllowance } from "./domain.ts";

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
