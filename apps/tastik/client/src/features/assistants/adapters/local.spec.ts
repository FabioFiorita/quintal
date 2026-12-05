import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { createLocalTastikClient } from "../../lists/adapters/local.ts";
import { connectedAssistantsQueryOptions } from "../connected-assistants.ts";
import { disconnectAssistantMutationOptions } from "../disconnect-assistant.ts";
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

test("disconnecting refreshes the cached assistants", async () => {
  const client = createLocalTastikClient({ subscribed: false });
  await client.signUp({ email: "owner@example.com", password: "correct horse battery" });
  const redirectUri = "https://assistant.example/callback";
  const clientId = client.registerAssistant({ clientName: "Claude", redirectUri });
  await client.approveOAuthConsent(
    {
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      code_challenge: "a".repeat(43),
      code_challenge_method: "S256",
    },
    "read",
  );
  const queryClient = new QueryClient();
  const assistants = connectedAssistantsQueryOptions(client);
  const stop = new QueryObserver(queryClient, assistants).subscribe(() => {});
  await vi.waitFor(() => expect(queryClient.getQueryData(assistants.queryKey)).toHaveLength(1));
  const [connected] = queryClient.getQueryData(assistants.queryKey) ?? [];

  await queryClient
    .getMutationCache()
    .build(queryClient, disconnectAssistantMutationOptions(client))
    .execute(connected!.id);

  await vi.waitFor(() => expect(queryClient.getQueryData(assistants.queryKey)).toEqual([]));
  stop();
  queryClient.clear();
});
