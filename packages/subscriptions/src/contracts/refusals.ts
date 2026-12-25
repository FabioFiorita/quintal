import { aiFailedCode, aiLimitReachedErrorSchema, type AiErrorCode } from "@quintal/ai/contracts";
import { accountRefusalCodes, type AccountRefusalCode } from "@quintal/api/contracts/rules";
import { accountErrorCodes, type AccountErrorCode } from "@quintal/auth/contracts";
import { z } from "zod";
import { subscriptionErrorCodes, type SubscriptionErrorCode } from "./codes.pure.ts";

export type SharedErrorCode =
  | AccountRefusalCode
  | AccountErrorCode
  | SubscriptionErrorCode
  | AiErrorCode;

export function refusalSchemas<const Own extends string>(ownCodes: readonly Own[]) {
  const codes = [
    ...ownCodes,
    ...accountRefusalCodes,
    ...accountErrorCodes,
    ...subscriptionErrorCodes,
  ] as const;
  return {
    refusalSchema: z.object({ error: z.enum(codes) }),
    refusalWithAiSchema: z.union([
      z.object({ error: z.enum([...codes, aiFailedCode]) }),
      aiLimitReachedErrorSchema,
    ]),
  };
}
