import type { SessionStore } from "@quintal/auth/client";
import type { DevelopmentServer } from "@quintal/auth/mobile/start-client";
import { developmentPhone } from "@quintal/phone/development";
import { tastik, useLists, type TastikClient } from "@tastik/client";
import { connectTastikSandbox, type TastikSandbox } from "@tastik/client/sandbox";
import { forgetFirstRun } from "@tastik/client/starting-points";
import { pricing, type Locale } from "@tastik/i18n";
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
  failNextImport: (client: TastikSandbox, error) => client.failNext("importV4Data", error),
  useCount: () => useLists().data?.length,
  async deleteEverything(client) {
    for (const { id } of await client.listLists()) await client.deleteList(id);
    await client.forgetStarterList();
  },
  forgetFirstRun,
  startingPoints,
});

export function developmentServer(
  language: Locale,
  session: SessionStore,
): DevelopmentServer<TastikClient> {
  return phone.server(session, { language }, connectTastikSandbox);
}
