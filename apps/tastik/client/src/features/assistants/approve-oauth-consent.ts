import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { AssistantScope, OAuthAuthorizeRequest } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { connectedAssistantsKey } from "./keys.ts";

export interface ApproveOAuthConsentVariables {
  request: OAuthAuthorizeRequest;
  scope: AssistantScope;
}

export function approveOAuthConsentMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: ({ request, scope }: ApproveOAuthConsentVariables) =>
      client.approveOAuthConsent(request, scope),
    onSuccess: (_decision, _variables, _result, { client: queryClient }) =>
      queryClient.invalidateQueries({ queryKey: connectedAssistantsKey }),
  });
}

export function useApproveOAuthConsent() {
  return useMutation(approveOAuthConsentMutationOptions(useTastikClient()));
}
