import { TastikApiError } from "@tastik/client";
import { limits } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";

export function problemMessage(t: Translate, error: unknown): string {
  if (!(error instanceof TastikApiError)) return t("app.unexpectedError");
  switch (error.body.error) {
    case "list_limit_reached":
      return t("lists.limitReached");
    case "item_limit_reached":
      return t("list.itemLimitReached");
    case "not_signed_in":
      return t("error.notSignedIn");
    case "list_not_found":
      return t("error.notFound");
    case "item_not_found":
      return t("error.itemNotFound");
    case "invalid_input":
      return t("lists.invalidName");
    default:
      return t("app.unexpectedError");
  }
}

export function validName(value: string): string | undefined {
  const name = value.trim().replace(/\s+/g, " ");
  return name.length >= 1 && name.length <= limits.nameLength ? name : undefined;
}

export function parseAmount(value: string): number | undefined {
  const text = value.trim().replace(/−/g, "-").replace(/\s/g, "").replace(",", ".");
  if (!/^[-+]?\d*\.?\d+$/.test(text)) return undefined;
  const amount = Number(text);
  return Math.abs(amount) <= limits.amount ? amount : undefined;
}

export function parseWhole(value: string, min: number, max: number): number | undefined {
  if (!/^\d+$/.test(value.trim())) return undefined;
  const number = Number(value.trim());
  return number >= min && number <= max ? number : undefined;
}
