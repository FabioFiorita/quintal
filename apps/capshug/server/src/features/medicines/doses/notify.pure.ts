const followUpAfterMinutes = 30;

export function followUpAt(dueAt: string) {
  return new Date(Date.parse(dueAt) + followUpAfterMinutes * 60_000).toISOString();
}

export function nextNotifyAfterUndo(dueAt: string, now: string) {
  if (dueAt > now) return dueAt;
  const followUp = followUpAt(dueAt);
  return followUp > now ? followUp : null;
}
