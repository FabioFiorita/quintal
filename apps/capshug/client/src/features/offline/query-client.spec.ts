import { expect, test } from "vitest";
import { CapshugApiError } from "../../errors.ts";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { medicinesQueryOptions } from "../medicines/medicines.ts";
import { createCapshugQueryClient } from "./query-client.ts";
import { resendVerificationMutationOptions } from "../account/resend-verification.ts";
import { sessionQueryOptions } from "../account/session.ts";

const newId = () => crypto.randomUUID();

test("when the server says nobody is signed in, the phone forgets the session and the account's data", async () => {
  const client = createLocalCapshugClient({ newId });
  const queryClient = createCapshugQueryClient(client);
  await queryClient.fetchQuery(sessionQueryOptions(client));
  await queryClient.fetchQuery(medicinesQueryOptions(client));

  client.failNext("resendVerification", new CapshugApiError(401, { error: "not_signed_in" }));
  await expect(
    queryClient
      .getMutationCache()
      .build(queryClient, resendVerificationMutationOptions(client))
      .execute(undefined),
  ).rejects.toBeInstanceOf(CapshugApiError);

  expect(queryClient.getQueryData(sessionQueryOptions(client).queryKey)).toBeNull();
  expect(queryClient.getQueryData(medicinesQueryOptions(client).queryKey)).toBeUndefined();
  queryClient.clear();
});

test("any other failure keeps the session", async () => {
  const client = createLocalCapshugClient({ newId });
  const queryClient = createCapshugQueryClient(client);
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
