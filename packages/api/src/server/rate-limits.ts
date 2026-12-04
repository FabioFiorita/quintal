export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export function rateLimits({
  AUTH_ATTEMPTS,
  CHANGES,
}: {
  AUTH_ATTEMPTS: RateLimiter;
  CHANGES: RateLimiter;
}) {
  return {
    allowAuthAttempt: async (request: Request) => {
      const key = request.headers.get("cf-connecting-ip") ?? "unknown";
      return (await AUTH_ATTEMPTS.limit({ key })).success;
    },
    allowChange: async (accountId: string) => (await CHANGES.limit({ key: accountId })).success,
  };
}
