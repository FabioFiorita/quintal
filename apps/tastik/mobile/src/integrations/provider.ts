import { integrationHooks } from "@quintal/phone";
import type { Integrations } from "./startup.ts";

export const { useIntegrations, useScreenViewed } = integrationHooks<Integrations>();
