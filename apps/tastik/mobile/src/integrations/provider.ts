import { createIntegrationsContext } from "@quintal/integrations/mobile";
import type { Integrations } from "./startup.ts";

export const { IntegrationsProvider, useIntegrations } = createIntegrationsContext<Integrations>();
