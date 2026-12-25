import { mutationOptions } from "@tanstack/react-query";
import type { OAuthAuthorizeRequest } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";

function denyOAuthConsentMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (request: OAuthAuthorizeRequest) => client.denyOAuthConsent(request),
  });
}

export const useDenyOAuthConsent = tastik.change(denyOAuthConsentMutationOptions);
