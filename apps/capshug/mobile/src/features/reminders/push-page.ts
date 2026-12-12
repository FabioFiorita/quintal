import type { PushData } from "@capshug/contracts";
import { requestedPageLink } from "../spotlight/requested-page-link.ts";

export function pushPageLink(push: PushData): string | null {
  switch (push.kind) {
    case "rhythm_chapter":
      return requestedPageLink(`/rhythm/${push.milestone}`);
    case "rhythm_month":
      return requestedPageLink(`/rhythm/months/${push.month}`);
    default:
      return null;
  }
}
