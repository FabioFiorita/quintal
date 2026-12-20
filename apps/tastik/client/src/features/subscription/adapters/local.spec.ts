import { createLocalTastikClient } from "../../lists/adapters/local.ts";
import { testTastikSubscription } from "./testing.ts";

testTastikSubscription("in-memory subscription", async () => {
  const client = createLocalTastikClient({ subscribed: false });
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
