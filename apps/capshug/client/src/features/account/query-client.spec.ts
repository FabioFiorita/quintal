import { expect, test } from "vitest";
import { CapshugApiError } from "../../errors.ts";
import { createLocalCapshugClient } from "./adapters/local.ts";
import { createCapshugQueryClient } from "./query-client.ts";
import { resendVerificationMutationOptions } from "./resend-verification.ts";
import { sessionQueryOptions } from "./session.ts";

test("when the server says nobody is signed in, the phone forgets the session and the account's data", async () => {
  const client = createLocalCapshugClient();
  const queryClient = createCapshugQueryClient();
  await queryClient.fetchQuery(sessionQueryOptions(client));
  queryClient.setQueryData(["capshug", "medicines"], ["Losartan"]);

  client.failNext("resendVerification", new CapshugApiError(401, { error: "not_signed_in" }));
  await expect(
    queryClient
      .getMutationCache()
      .build(queryClient, resendVerificationMutationOptions(client))
      .execute(undefined),
  ).rejects.toBeInstanceOf(CapshugApiError);

  expect(queryClient.getQueryData(sessionQueryOptions(client).queryKey)).toBeNull();
  expect(queryClient.getQueryData(["capshug", "medicines"])).toBeUndefined();
  queryClient.clear();
});

test("any other failure keeps the session", async () => {
  const client = createLocalCapshugClient();
  const queryClient = createCapshugQueryClient();
  await queryClient.fetchQuery(sessionQueryOptions(client));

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
