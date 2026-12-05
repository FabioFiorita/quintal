import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { OAuthAuthorizeRequest } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export function denyOAuthConsentMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (request: OAuthAuthorizeRequest) => client.denyOAuthConsent(request),
  });
}

export function useDenyOAuthConsent() {
  return useMutation(denyOAuthConsentMutationOptions(useTastikClient()));
}
