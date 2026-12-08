export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export function perConnection(limiter: RateLimiter) {
  return async (request: Request) => {
    const key = request.headers.get("cf-connecting-ip") ?? "unknown";
    return (await limiter.limit({ key })).success;
  };
}

export function rateLimits({
  AUTH_ATTEMPTS,
  CHANGES,
}: {
  AUTH_ATTEMPTS: RateLimiter;
  CHANGES: RateLimiter;
}) {
  return {
    allowAuthAttempt: perConnection(AUTH_ATTEMPTS),
    allowChange: async (accountId: string) => (await CHANGES.limit({ key: accountId })).success,
  };
}
