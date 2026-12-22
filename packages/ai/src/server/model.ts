import type { AiModel, AiRequest } from "../models/model.ts";
import { allWithinMonthlyLimit, withinMonthlyLimit, type AiAllowance } from "./domain.ts";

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

export function generateAllForAccount<Output>(
  context: AiContext,
  accountId: string,
  requests: readonly AiRequest<Output>[],
) {
  return allWithinMonthlyLimit(
    context,
    accountId,
    requests.map((request) => () => context.model.generate(request)),
  );
}
