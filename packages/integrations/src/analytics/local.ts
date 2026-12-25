export function createLocalAnalytics<Entry extends { properties: object }, Analytics>(
  createAnalytics: (record: (entry: Entry) => void) => Analytics,
  onEntry?: (entry: Entry) => void,
) {
  const entries: Entry[] = [];
  const analytics = createAnalytics((entry) => {
    entries.push(entry);
    onEntry?.(entry);
  });
  const read = () => entries.map((entry) => ({ ...entry, properties: { ...entry.properties } }));
  return { analytics, read };
}
