import { importEventSchemas } from "@quintal/import/contracts";
import { phonePurchaseEventSchemas } from "@quintal/subscriptions/contracts";
import { appEventSchemas, notificationEventSchemas } from "./app-events.ts";

export { notificationEventSchemas };

export function phoneEventSchemas<const Screen extends string>(screens: readonly Screen[]) {
  return {
    ...appEventSchemas(["paywall", "import", ...screens]),
    ...phonePurchaseEventSchemas,
    ...importEventSchemas,
  };
}

export type PhoneEventSchemas = ReturnType<typeof phoneEventSchemas<never>>;
