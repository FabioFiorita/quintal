import type { ApiErrorCode } from "@tastik/contracts";
import type { z } from "zod";
import { TastikApiError, TastikContractError } from "../../../product.ts";

export function fail(status: number, error: Exclude<ApiErrorCode, "ai_limit_reached">): never {
  throw new TastikApiError(status, { error });
}

export function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) fail(400, "invalid_input");
  return result.data;
}

export function checked<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
): z.output<Schema> {
  const result = schema.safeParse(value);
  if (!result.success) throw new TastikContractError(200, result.error);
  return result.data;
}
