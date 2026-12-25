import type { KeepOffline } from "@quintal/api/client";
import { followNetwork, restoreOffline } from "@quintal/api/mobile";
import { startPhoneClient, type PhoneServer } from "@quintal/auth/mobile/start-client";
import { pickLocale, type Locale } from "@quintal/i18n/locales";
import { reportUncaughtErrors } from "@quintal/integrations/mobile";
import { refetchWhenAppReturns } from "@quintal/ui/mobile";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import type { PhoneEventSchemas } from "./events.ts";
import { phoneRoot, type PhoneScreens } from "./phone-root.tsx";
import type { FirstRunOnPhone, PhoneIntegrations } from "./start-integrations.ts";

export function startPhone<
  Client,
  Translate,
  Integrations extends PhoneIntegrations<PhoneEventSchemas> & FirstRunOnPhone,
>({
  startIntegrations,
  server: phoneServer,
  createQueryClient,
  keepOffline,
  ...screens
}: PhoneScreens<Client, Translate> & {
  product: { readonly name: string; readonly sessionKey: QueryKey };
  startIntegrations: (locale: Locale) => Integrations;
  server: PhoneServer<Client, Integrations>;
  createQueryClient: (client: Client) => QueryClient;
  keepOffline: KeepOffline;
}) {
  const locale = pickLocale(getLocales().map(({ languageTag }) => languageTag));
  const integrations = startIntegrations(locale);
  const { reporting } = integrations;
  reportUncaughtErrors(reporting);
  refetchWhenAppReturns();
  followNetwork();
  const { client, server, keepsData, versionGate } = startPhoneClient(
    screens.product.name,
    locale,
    phoneServer,
    integrations,
  );
  const queryClient = createQueryClient(client);
  integrations.forgetOnSignOut(queryClient, screens.product.sessionKey);
  const ready = restoreOffline(queryClient, keepsData ? keepOffline : undefined);
  const phone = { locale, integrations, reporting, client, server, queryClient, ready };
  return {
    ...phone,
    t: screens.translator(locale),
    ...phoneRoot({ ...phone, versionGate }, screens),
  };
}
