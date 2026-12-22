import { madeStarterListQueryOptions, subscriptionQueryOptions } from "@tastik/client";
import type { TastikServices } from "../../app.tsx";
import { currentSession } from "../verify-email/session.ts";

export async function starterListJustMade(services: TastikServices) {
  const { client, queryClient, starterList } = services;
  const session = await currentSession(services);
  if (!session) return undefined;
  const subscription = await queryClient.query({
    ...subscriptionQueryOptions(client),
    staleTime: "static",
  });
  if (!subscription.active) return undefined;
  const options = madeStarterListQueryOptions(client, queryClient, starterList, session.account.id);
  if (queryClient.getQueryData(options.queryKey) !== undefined) return undefined;
  try {
    return (await queryClient.query(options)) ?? undefined;
  } catch {
    return undefined;
  }
}
