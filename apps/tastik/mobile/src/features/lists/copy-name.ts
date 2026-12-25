import { cutBetweenCharacters } from "@quintal/api/contracts/rules";
import { limits } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";

export function copyName(t: Translate, name: string): string {
  const suffix = t("lists.copyName", { name: "" });
  const room = limits.nameLength - suffix.length;
  return t("lists.copyName", { name: cutBetweenCharacters(name, room).trimEnd() });
}
