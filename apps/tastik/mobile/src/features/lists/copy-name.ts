import { limits } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";

export function copyName(t: Translate, name: string): string {
  const suffix = t("lists.copyName", { name: "" });
  const room = limits.nameLength - suffix.length;
  const kept = name.length > room ? name.slice(0, room).trimEnd() : name;
  return t("lists.copyName", { name: kept });
}
