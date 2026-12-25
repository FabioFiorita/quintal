import { tastik } from "../../product.ts";
import { oauthConsentKey } from "./keys.ts";

export const [, useOAuthConsent] = tastik.query(
  oauthConsentKey,
  (client, signal, request) => client.oauthConsentDetails(request, signal),
  { retry: false },
);
