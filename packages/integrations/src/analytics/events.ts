import type { ZodObject, z } from "zod";

export type EventSchemas = Readonly<Record<string, ZodObject>>;

export type AnalyticsEntry<Schemas extends EventSchemas> = {
  [Name in keyof Schemas & string]: { event: Name; properties: z.infer<Schemas[Name]> };
}[keyof Schemas & string];

export interface EventAnalytics<Schemas extends EventSchemas> {
  record<Name extends keyof Schemas & string>(
    event: Name,
    properties: z.infer<Schemas[Name]>,
  ): void;
}

export function createAnalytics<Schemas extends EventSchemas>(
  eventSchemas: Schemas,
  send: (entry: AnalyticsEntry<Schemas>) => void,
): EventAnalytics<Schemas> {
  return {
    record: (event, properties) =>
      send({ event, properties: eventSchemas[event]?.parse(properties) } as never),
  };
}
