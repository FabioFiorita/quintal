import { pullRequestState } from "@porcelain/client";
import type { PullRequestState, Topic } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { GitMergeIcon, GitPullRequestClosedIcon, GitPullRequestIcon } from "@/ui/icons.ts";

export const pullRequestColors: Record<PullRequestState, string> = {
  open: "text-added",
  failing: "text-removed",
  merged: "text-merged",
  closed: "text-muted-foreground",
};

export function PullRequestLink({
  topic,
  merged,
  className,
}: {
  topic: Pick<Topic, "prNumber" | "prUrl" | "prState">;
  merged: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  const { prNumber, prUrl } = topic;
  if (!prNumber) return null;
  const state = pullRequestState(topic, merged);
  const says = state && state !== "open" ? t(`pullRequest.${state}`) : undefined;
  const Icon =
    state === "merged"
      ? GitMergeIcon
      : state === "closed"
        ? GitPullRequestClosedIcon
        : GitPullRequestIcon;
  const words = (
    <>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="font-mono text-xs">#{prNumber}</span>
    </>
  );
  const look = `flex shrink-0 items-center gap-1 ${state ? pullRequestColors[state] : ""} ${className ?? ""}`;
  if (!prUrl) {
    return (
      <span className={look} title={says}>
        {words}
        {says ? <span className="sr-only">{says}</span> : null}
      </span>
    );
  }
  const opens = t("topic.openPullRequest");
  return (
    <a
      href={prUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={[says, opens].filter(Boolean).join(". ")}
      aria-label={[`${opens} #${prNumber}`, says].filter(Boolean).join(", ")}
      className={`${look} rounded-md transition-colors hover:bg-pick`}
    >
      {words}
    </a>
  );
}
