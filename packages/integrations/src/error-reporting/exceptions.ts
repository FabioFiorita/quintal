import { withoutAddressQueries } from "./addresses.ts";

const keptFrameFields = ["platform", "filename", "function", "lineno", "colno", "in_app"];

interface SentException {
  type?: unknown;
  mechanism?: unknown;
  stacktrace?: { type?: unknown; frames?: Record<string, unknown>[] };
}

function withoutMessages(exceptions: unknown) {
  if (!Array.isArray(exceptions)) return [];
  return (exceptions as SentException[]).map(({ type, mechanism, stacktrace }) => ({
    type,
    mechanism,
    ...(stacktrace && {
      stacktrace: {
        type: stacktrace.type,
        frames: (stacktrace.frames ?? []).map((frame) =>
          Object.fromEntries(
            keptFrameFields.flatMap((field) => (field in frame ? [[field, frame[field]]] : [])),
          ),
        ),
      },
    }),
  }));
}

export function safeErrorProperty([name, value]: [string, unknown]) {
  return [name, name === "$exception_list" ? withoutAddressQueries(withoutMessages(value)) : value];
}
