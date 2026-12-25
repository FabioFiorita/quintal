import { createIntegrationsContext } from "@quintal/integrations/mobile";
import type { ScreenName } from "./analytics/events.ts";
import type { Integrations } from "./startup.ts";

export const { IntegrationsProvider, useIntegrations, useScreenViewed } = createIntegrationsContext<
  Integrations,
  ScreenName
>();
