import { integrationHooks } from "@quintal/phone/app";
import type { Integrations } from "./startup.ts";

export const { useIntegrations, useScreenViewed } = integrationHooks<Integrations>();
