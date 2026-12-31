import { integrationHooks } from "./app-integrations.tsx";
import type { PhoneEventSchemas } from "./events.ts";
import type { FirstRunOnPhone, PhoneIntegrations } from "./start-integrations.ts";

export { integrationHooks, IntegrationsProvider } from "./app-integrations.tsx";

export const { useIntegrations: useSharedIntegrations, useScreenViewed: useSharedScreenViewed } =
  integrationHooks<PhoneIntegrations<PhoneEventSchemas> & FirstRunOnPhone>();
