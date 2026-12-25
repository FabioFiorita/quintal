import { Platform } from "react-native";
import { phoneUserAgent } from "@quintal/auth/client";
import { developmentPhone } from "@quintal/phone/development";
import { tastik, useLists, type FirstRunOnDevice, type TastikClient } from "@tastik/client";
import { createLocalTastikClient, type LocalTastikClient } from "@tastik/client/local";
import { pricing } from "@tastik/i18n";
import { randomUUID } from "expo-crypto";
import { oldTastikPhones } from "./features/import/fixtures.ts";
import { eventSchemas } from "./integrations/analytics/events.ts";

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
  forgetFirstRun: ({ onboarding }: FirstRunOnDevice) => onboarding.forget(),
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
      lists: [
        {
          name: "Lisbon trip",
          icon: "luggage",
          color: "sky",
          kind: "simple",
          items: [
            { name: "Passport", done: true },
            { name: "Light jacket" },
            { name: "Walking shoes" },
            { name: "Charger" },
          ],
        },
        {
          name: "Groceries",
          icon: "cart",
          color: "green",
          kind: "stepper",
          items: [
            { name: "Lemons", count: 3 },
            { name: "Oat milk", count: 2 },
            { name: "Eggs", count: 12, step: 6 },
          ],
        },
        {
          name: "Trip costs",
          icon: "plane",
          color: "amber",
          kind: "calculator",
          items: [
            { name: "Flat, 3 nights", amount: 420 },
            { name: "Train from the airport", amount: 18.5 },
            { name: "Museum refund", amount: -12 },
          ],
        },
        {
          name: "Kitchen",
          icon: "house",
          color: "orange",
          kind: "kanban",
          items: [
            { name: "Order the sink", stage: "doing" },
            { name: "Paint the ceiling" },
            { name: "Measure the window" },
            { name: "Pick the tiles", stage: "done" },
          ],
        },
        {
          name: "Weekend",
          icon: "star",
          color: "violet",
          kind: "multi",
          showTotal: true,
          items: [
            { name: "Book the table", kind: "simple" },
            { name: "Guests", kind: "stepper", count: 4 },
            { name: "Wine", kind: "calculator", amount: 60 },
            { name: "Fix the bike", kind: "kanban", stage: "doing" },
          ],
        },
      ],
    }),
  );
}
