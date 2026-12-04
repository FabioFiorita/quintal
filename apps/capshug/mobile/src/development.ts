import { createAnalytics } from "./integrations/analytics/events.ts";
import {
  createLocalAnalytics,
  createLocalErrorReporting,
} from "@quintal/integrations/mobile/local";
import type { CapshugClient } from "@capshug/client";
import { createLocalCapshugClient } from "@capshug/client/local";
import { randomUUID } from "expo-crypto";
import { addSampleMedicines } from "./development-medicines.ts";
import type { Integrations } from "./integrations/startup.ts";
import { deviceTimeZone } from "./server.ts";

export function developmentIntegrations(): Integrations {
  const { analytics } = createLocalAnalytics(createAnalytics, (entry) =>
    console.info(`CAPSHUG_ANALYTICS ${JSON.stringify(entry)}`),
  );
  const { reporting } = createLocalErrorReporting(({ error, where, fatal }) =>
    console.info(`CAPSHUG_ERROR ${JSON.stringify({ message: error.message, where, fatal })}`),
  );
  return { analytics, reporting };
}

export function developmentClient(): CapshugClient {
  const client = createLocalCapshugClient({
    newId: randomUUID,
    timeZone: deviceTimeZone,
    deliverEmail: (mail) => console.info(`CAPSHUG_ACCOUNT_EMAIL ${JSON.stringify(mail)}`),
  });
  const listAfterSamples = client.holdNext("listMedicines");
  void addSampleMedicines(client)
    .catch((error: unknown) => console.error("CAPSHUG_SAMPLES", error))
    .finally(listAfterSamples);
  return client;
}
