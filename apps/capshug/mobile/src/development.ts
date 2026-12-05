import { createAnalytics } from "./integrations/analytics/events.ts";
import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import type { CapshugClient } from "@capshug/client";
import { createLocalCapshugClient } from "@capshug/client/local";
import { randomUUID } from "expo-crypto";
import { addSampleMedicines } from "./development-medicines.ts";
import type { Integrations } from "./integrations/startup.ts";
import { deviceTimeZone } from "./server.ts";

export function developmentIntegrations(): Omit<Integrations, "sharing"> {
  const { analytics } = createLocalAnalytics(createAnalytics, (entry) =>
    console.info(`CAPSHUG_ANALYTICS ${JSON.stringify(entry)}`),
  );
  const { reporting } = createLocalErrorReporting(errorContextSchema, ({ error, where, fatal }) =>
    console.info(`CAPSHUG_ERROR ${JSON.stringify({ message: error.message, where, fatal })}`),
  );
  return { analytics, reporting };
}

const samplesStartedHoursAgo = 12;

export function developmentClient(): CapshugClient {
  let hoursBack = samplesStartedHoursAgo;
  const client = createLocalCapshugClient({
    newId: randomUUID,
    timeZone: deviceTimeZone,
    now: () => new Date(Date.now() - hoursBack * 3_600_000).toISOString(),
    deliverEmail: (mail) => console.info(`CAPSHUG_ACCOUNT_EMAIL ${JSON.stringify(mail)}`),
  });
  const listAfterSamples = client.holdNext("listMedicines");
  const dayAfterSamples = client.holdNext("day");
  void addSampleMedicines(client)
    .catch((error: unknown) => console.error("CAPSHUG_SAMPLES", error))
    .finally(() => {
      hoursBack = 0;
      listAfterSamples();
      dayAfterSamples();
    });
  return client;
}
