import { z } from "zod";

const count = z.number().int().min(0);

export const importEventSchemas = {
  import_offered: z.object({ state: z.enum(["offer", "waiting", "receipt"]) }),
  import_declined: z.object({}),
  import_started: z.object({}),
  import_completed: z.object({
    already_imported: z.boolean(),
    adjusted: count,
    left_behind: count,
  }),
  import_failed: z.object({ code: z.string().regex(/^[a-z0-9_]{1,64}$/) }),
  import_checked: z.object({
    result: z.enum(["no_file", "empty", "ready", "waiting", "failed"]),
    current_store: z.enum(["missing", "empty", "has_data", "unknown"]),
    older_store: z.enum(["has_data", "none", "unknown"]),
    stores: z.enum(["current", "current_and_older", "unknown", "not_read"]),
  }),
};

export const unpromptedImportEvents = [
  "import_checked",
] as const satisfies readonly ImportEventName[];

export type ImportEventName = keyof typeof importEventSchemas;
type Properties = { [Name in ImportEventName]: z.infer<(typeof importEventSchemas)[Name]> };
export type ImportEvent = {
  [Name in ImportEventName]: { event: Name; properties: Properties[Name] };
}[ImportEventName];

export function importEvent<Name extends ImportEventName>(
  event: Name,
  properties: Properties[Name],
): ImportEvent {
  return { event, properties: importEventSchemas[event].parse(properties) } as ImportEvent;
}
