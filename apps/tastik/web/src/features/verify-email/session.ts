import { sessionQueryOptions } from "@tastik/client";
import type { TastikServices } from "../../app.tsx";

export async function currentSession({
  client,
  queryClient,
}: Pick<TastikServices, "client" | "queryClient">) {
  const options = sessionQueryOptions(client);
  const known = await queryClient.query({ ...options, staleTime: "static" });
  if (!known || known.account.emailVerified) return known;
  try {
    return await queryClient.query({ ...options, staleTime: 0 });
  } catch {
    return known;
  }
}
