import { queryOptions, useQuery } from "@tanstack/react-query";
import type { OAuthAuthorizeRequest } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { oauthConsentKey } from "./keys.ts";

export function oauthConsentQueryOptions(client: TastikClient, request: OAuthAuthorizeRequest) {
  return queryOptions({
    queryKey: oauthConsentKey(request),
    queryFn: ({ signal }) => client.oauthConsentDetails(request, signal),
    retry: false,
  });
}

export function useOAuthConsent(request: OAuthAuthorizeRequest) {
  return useQuery(oauthConsentQueryOptions(useTastikClient(), request));
}
