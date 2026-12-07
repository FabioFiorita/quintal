export function withoutAddressQueries(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutAddressQueries);
  if (typeof value === "string") return withoutQuery(value);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, entry]) => [name, withoutAddressQueries(entry)]),
  );
}

function withoutQuery(text: string): string {
  return text.replace(/(https?:\/\/[^\s?#"']*)[?#][^\s"']*/g, "$1");
}
