import { AiError, type AiModel, type AiRequest } from "../models/model.ts";
import { appleSchemaOf, type AppleSchema } from "./schema.ts";

/**
 * Apple's Foundation Model on Private Cloud Compute, reached through the phone. It never
 * counts against an account's monthly AI allowance, because Capshug's server doesn't run it.
 */
export interface AppleModel extends AiModel {
  isAvailable(): Promise<boolean>;
}

export const appleModelAvailabilities = [
  "available",
  "deviceNotEligible",
  "systemNotReady",
  "unsupportedSystem",
] as const;

export type AppleModelAvailability = (typeof appleModelAvailabilities)[number];

/** What the Swift module receives, as JSON. */
export interface AppleModelRequest {
  readonly instructions: string;
  readonly prompt: string;
  readonly schema: AppleSchema;
  readonly images: readonly { readonly mimeType: string; readonly data: string }[];
}

/** The Swift side, from @quintal/apple/mobile; null where the platform has no Apple model. */
export interface AppleModelNative {
  availability(): Promise<string>;
  respond(request: string): Promise<string>;
}

function requestOf(request: AiRequest<unknown>): AppleModelRequest {
  return {
    instructions: request.instructions,
    prompt: request.prompt,
    schema: appleSchemaOf(request.schema),
    images: (request.images ?? []).map(({ mimeType, data }) => ({ mimeType, data })),
  };
}

export function createAppleModel(native: AppleModelNative | null): AppleModel {
  return {
    async isAvailable() {
      if (native === null) return false;
      try {
        return (await native.availability()) === "available";
      } catch {
        return false;
      }
    },
    async generate(request) {
      if (native === null) throw new AiError("ai_failed");
      try {
        const answer: unknown = JSON.parse(await native.respond(JSON.stringify(requestOf(request))));
        return request.schema.parse(answer);
      } catch (cause) {
        throw new AiError("ai_failed", { cause });
      }
    },
  };
}
