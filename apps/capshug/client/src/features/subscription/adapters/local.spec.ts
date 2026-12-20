import { createLocalCapshugClient } from "../../medicines/adapters/local.ts";
import { testCapshugSubscription } from "./testing.ts";

const newId = () => crypto.randomUUID();
const now = () => "2026-12-04T10:00:00.000Z";
const timeZone = () => "America/Sao_Paulo";

testCapshugSubscription("in-memory subscription", async () => {
  const client = createLocalCapshugClient({ newId, now, timeZone, subscribed: false });
  return {
    client,
    subscribe: (plan) =>
      client.subscribe({
        plan: plan?.plan ?? "yearly",
        trial: plan?.trial,
        until: "2027-01-04T10:00:00.000Z",
      }),
    lapse: client.lapse,
  };
});
