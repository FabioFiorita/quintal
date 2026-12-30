import { pullRequestState } from "@porcelain/client";
import type { Topic } from "@porcelain/contracts";
import { useLanguage } from "../language.ts";

const looks = {
  open: { tone: "added", icon: "pullRequest" },
  failing: { tone: "removed", icon: "pullRequest" },
  merged: { tone: "merged", icon: "mergedPullRequest" },
  closed: { tone: undefined, icon: "closedPullRequest" },
} as const;

export function usePullRequestLook(topic: Pick<Topic, "prState">, merged: boolean) {
  const { t } = useLanguage();
  const state = pullRequestState(topic, merged);
  return {
    ...(state ? looks[state] : { tone: undefined, icon: "pullRequest" as const }),
    says: state && state !== "open" ? t(`pullRequest.${state}`) : undefined,
  };
}
