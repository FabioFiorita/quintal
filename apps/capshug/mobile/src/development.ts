import type { CapshugClient } from "@capshug/client";
import { createLocalCapshugClient } from "@capshug/client/local";
import { createLocalAnalytics } from "./integrations/analytics/local.ts";
import { createLocalErrorReporting } from "./integrations/error-reporting/local.ts";
import type { Integrations } from "./integrations/startup.ts";

export function developmentIntegrations(): Integrations {
  const { analytics } = createLocalAnalytics((entry) =>
    console.info(`CAPSHUG_ANALYTICS ${JSON.stringify(entry)}`),
  );
  const { reporting } = createLocalErrorReporting(({ error, where, fatal }) =>
    console.info(`CAPSHUG_ERROR ${JSON.stringify({ message: error.message, where, fatal })}`),
  );
  return { analytics, reporting };
}

export function developmentClient(): CapshugClient {
  return createLocalCapshugClient({
    deliverEmail: (mail) => console.info(`CAPSHUG_ACCOUNT_EMAIL ${JSON.stringify(mail)}`),
  });
}
