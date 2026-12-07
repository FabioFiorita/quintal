import { localeFrom } from "@quintal/auth/server";
import type { Reader } from "./domain.ts";

function knownTimeZone(value: unknown) {
  if (typeof value !== "string" || value === "") return null;
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

export function readerOf(request: Request): Reader {
  const { cf } = request as Request & { cf?: { timezone?: unknown } };
  return {
    locale: localeFrom(request.headers.get("accept-language")),
    timeZone: knownTimeZone(cf?.timezone),
  };
}
