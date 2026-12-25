import { createIntegrationsContext } from "@quintal/integrations/provider";
import type { Integrations } from "./startup.ts";

export const { IntegrationsProvider, useIntegrations } = createIntegrationsContext<Integrations>();
