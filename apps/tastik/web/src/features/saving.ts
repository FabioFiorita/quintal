import { TastikApiError } from "@tastik/client";

type SaveFailure = "lists.limitReached" | "list.itemLimitReached" | "lists.saveFailure";

const messages: Partial<Record<string, SaveFailure>> = {
  list_limit_reached: "lists.limitReached",
  item_limit_reached: "list.itemLimitReached",
};

export function saveFailure(error: unknown): SaveFailure {
  const code = error instanceof TastikApiError ? error.body.error : undefined;
  return (code && messages[code]) ?? "lists.saveFailure";
}
