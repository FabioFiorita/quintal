import { integrationHooks, type KeptUntilSignOut } from "./app-integrations.tsx";
import type { PhoneEventSchemas } from "./events.ts";
import type { PhoneIntegrations } from "./start-integrations.ts";

export { integrationHooks, IntegrationsProvider } from "./app-integrations.tsx";

export const { useIntegrations: useSharedIntegrations, useScreenViewed: useSharedScreenViewed } =
  integrationHooks<PhoneIntegrations<PhoneEventSchemas> & KeptUntilSignOut>();
