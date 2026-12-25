import { integrationHooks } from "@quintal/phone/integrations";
import type { Integrations } from "./startup.ts";

export const { useIntegrations, useScreenViewed } = integrationHooks<Integrations>();
