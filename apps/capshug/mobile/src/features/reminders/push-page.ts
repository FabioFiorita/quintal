import type { PushData } from "@capshug/contracts";
import { requestedPageLink, todayPage } from "../spotlight/requested-page-link.ts";

export function pushPageLink(push: PushData): string | null {
  switch (push.kind) {
    case "doses_due":
    case "doses_follow_up":
      return requestedPageLink(todayPage);
    case "rhythm_chapter":
      return requestedPageLink(`/rhythm/${push.milestone}`);
    case "rhythm_month":
      return requestedPageLink(`/rhythm/months/${push.month}`);
    default:
      return null;
  }
}
