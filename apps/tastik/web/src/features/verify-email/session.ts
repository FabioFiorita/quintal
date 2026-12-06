import { sessionQueryOptions } from "@tastik/client";
import type { TastikServices } from "../../app.tsx";

export async function currentSession({
  client,
  queryClient,
}: Pick<TastikServices, "client" | "queryClient">) {
  const options = sessionQueryOptions(client);
  const known = await queryClient.ensureQueryData(options);
  if (!known || known.account.emailVerified) return known;
  try {
    return await queryClient.fetchQuery({ ...options, staleTime: 0 });
  } catch {
    return known;
  }
}
