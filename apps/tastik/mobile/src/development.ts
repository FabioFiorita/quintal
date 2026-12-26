import { Platform } from "react-native";
import { phoneUserAgent } from "@quintal/auth/client";
import { developmentPhone } from "@quintal/phone/development";
import { tastik, useLists, type TastikClient } from "@tastik/client";
import { createLocalTastikClient, type LocalTastikClient } from "@tastik/client/local";
import { forgetFirstRun, sampleLists } from "@tastik/client/starting-points";
import { pricing } from "@tastik/i18n";
import { randomUUID } from "expo-crypto";
import { oldTastikPhones } from "./features/import/fixtures.ts";
import { eventSchemas } from "./integrations/analytics/events.ts";
import { startingPoints } from "./starting-points.ts";

export const phone = developmentPhone({
  product: tastik,
  eventSchemas,
  pricing,
  dictation: "Oat milk",
  oldPhones: oldTastikPhones,
  oldPhoneLabels: {
    everyday: "Tastik 4 lists",
    untidy: "Untidy Tastik 4 lists",
    mixed: "Mixed data",
    unsupported: "No supported lists",
    none: "No old app",
  },
  failNextImport: (client: LocalTastikClient, error) => client.failNext("importV4Data", error),
  useCount: () => useLists().data?.length,
  async deleteEverything(client) {
    for (const { id } of await client.listLists()) await client.deleteList(id);
    client.forgetStarterList();
  },
  forgetFirstRun,
  startingPoints,
});

export function developmentClient(): TastikClient {
  return phone.use(
    createLocalTastikClient({
      newId: randomUUID,
      userAgent: phoneUserAgent("Tastik", Platform),
      otherDevices: [
        {
          userAgent:
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          lastActiveAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
        },
        {
          userAgent: "Tastik (iPad; iOS 18.2)",
          lastActiveAt: new Date(Date.now() - 9 * 86_400_000).toISOString(),
        },
      ],
      deliverEmail: (mail) => console.info(`TASTIK_ACCOUNT_EMAIL ${JSON.stringify(mail)}`),
      lists: sampleLists,
    }),
  );
}
