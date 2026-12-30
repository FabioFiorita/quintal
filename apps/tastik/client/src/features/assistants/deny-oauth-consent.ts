import { changeOptions, inNoLine, refreshesNothing } from "@quintal/api/client";
import type { OAuthAuthorizeRequest } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";

function denyOAuthConsentMutationOptions(client: TastikClient) {
  return changeOptions({
    ...inNoLine,
    ...refreshesNothing,
    mutationFn: (request: OAuthAuthorizeRequest) => client.denyOAuthConsent(request),
  });
}

export const useDenyOAuthConsent = tastik.change(denyOAuthConsentMutationOptions);
