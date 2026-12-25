import { createLocalTastikClient } from "../../lists/adapters/local.ts";
import { testConnectedAssistants } from "./testing.ts";

testConnectedAssistants("in-memory connected assistants", async (now) => {
  const client = createLocalTastikClient({ subscribed: false, now });
  await client.signUp({ email: "owner@example.com", password: "correct horse battery" });
  return {
    client,
    origin: "http://tastik.local",
    register: async (input) => client.registerAssistant(input),
    finishConnecting: async () => {},
  };
});
