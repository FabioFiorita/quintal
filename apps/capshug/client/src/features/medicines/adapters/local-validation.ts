import { scheduleErrorCodes, type ApiErrorCode } from "@capshug/contracts";
import { checkedOutput } from "@quintal/api/client/local";
import type { z } from "zod";
import { CapshugApiError, CapshugContractError } from "../../../product.ts";

export function fail(status: number, error: Exclude<ApiErrorCode, "ai_limit_reached">): never {
  throw new CapshugApiError(status, { error });
}

const isScheduleCode = (message: string): message is (typeof scheduleErrorCodes)[number] =>
  scheduleErrorCodes.some((code) => code === message);

export function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const code = result.error.issues.map(({ message }) => message).find(isScheduleCode);
  fail(400, code ?? "invalid_input");
}

export function checked<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
): z.output<Schema> {
  return checkedOutput(schema, value, (cause) => new CapshugContractError(200, cause));
}
