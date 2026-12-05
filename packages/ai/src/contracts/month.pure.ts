export function usageMonth(now: string) {
  return new Date(now).toISOString().slice(0, 7);
}

export function monthlyResetAt(now: string) {
  const today = new Date(now);
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)).toISOString();
}
