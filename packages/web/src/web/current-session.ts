import type { sessionQueryOptions } from "@quintal/auth/client";
import type { QueryClient } from "@tanstack/react-query";

export async function currentSession<Prefix extends string>(
  queryClient: QueryClient,
  options: ReturnType<typeof sessionQueryOptions<Prefix>>,
) {
  const known = await queryClient.query({ ...options, staleTime: "static" });
  if (!known || known.account.emailVerified) return known;
  try {
    return await queryClient.query({ ...options, staleTime: 0 });
  } catch {
    return known;
  }
}
