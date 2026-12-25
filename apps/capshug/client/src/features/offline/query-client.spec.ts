import { expect, test } from "vitest";
import { CapshugApiError } from "../../errors.ts";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { createCapshugQueryClient } from "./query-client.ts";
import { resendVerificationMutationOptions, sessionQueryOptions } from "../account/session.ts";

const newId = () => crypto.randomUUID();

test("any other failure keeps the session", async () => {
  const client = createLocalCapshugClient({ newId });
  const queryClient = createCapshugQueryClient(client);
  await queryClient.query(sessionQueryOptions(client));

  client.failNext("resendVerification", new CapshugApiError(429, { error: "too_many_requests" }));
  await expect(
    queryClient
      .getMutationCache()
      .build(queryClient, resendVerificationMutationOptions(client))
      .execute(undefined),
  ).rejects.toBeInstanceOf(CapshugApiError);

  expect(queryClient.getQueryData(sessionQueryOptions(client).queryKey)).not.toBeNull();
  queryClient.clear();
});
