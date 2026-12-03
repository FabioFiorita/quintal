import { createLocalAnalytics } from "./integrations/analytics/local.ts";
import { createLocalErrorReporting } from "./integrations/error-reporting/local.ts";
import type { Integrations } from "./integrations/startup.ts";

export function developmentIntegrations(): Integrations {
  const { analytics } = createLocalAnalytics((entry) =>
    console.info(`TASTIK_ANALYTICS ${JSON.stringify(entry)}`),
  );
  const { reporting } = createLocalErrorReporting(({ error, where, fatal }) =>
    console.info(`TASTIK_ERROR ${JSON.stringify({ message: error.message, where, fatal })}`),
  );
  return { analytics, reporting };
}
