export function screenAnalytics<Entry extends { event: string }, Analytics>(
  local: { analytics: Analytics; read: () => Entry[] },
  unprompted: readonly string[],
) {
  return {
    analytics: local.analytics,
    read: () => local.read().filter(({ event }) => !unprompted.includes(event)),
    readAll: local.read,
  };
}
