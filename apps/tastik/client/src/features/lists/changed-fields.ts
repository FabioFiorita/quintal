export function changedFields<Fields extends object>(before: object, next: Fields) {
  const kept = new Map<string, unknown>(Object.entries(before));
  return Object.fromEntries(
    Object.entries(next).filter(
      ([field, value]) => value !== undefined && value !== kept.get(field),
    ),
  ) as Partial<Fields>;
}
