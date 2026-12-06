import type { ZodObject } from "zod";

export function declaredProperties(
  eventSchemas: Readonly<Record<string, ZodObject>>,
  event: string,
  properties: unknown,
) {
  if (!Object.hasOwn(eventSchemas, event)) return;
  const schema = eventSchemas[event];
  const result = schema?.safeParse(properties);
  if (!schema || !result?.success) return;
  const parsed: Record<string, unknown> = result.data;
  return Object.fromEntries(
    Object.keys(schema.shape)
      .filter((name) => Object.hasOwn(parsed, name))
      .map((name) => [name, parsed[name]]),
  );
}
