import type { Topic } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { GitPullRequestIcon } from "@/ui/icons.ts";

export function PullRequestLink({
  topic: { prNumber, prUrl },
  className,
}: {
  topic: Pick<Topic, "prNumber" | "prUrl">;
  className?: string;
}) {
  const { t } = useLanguage();
  if (!prNumber) return null;
  const words = (
    <>
      <GitPullRequestIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="font-mono text-xs">#{prNumber}</span>
    </>
  );
  const look = `flex shrink-0 items-center gap-1 ${className ?? ""}`;
  if (!prUrl) return <span className={look}>{words}</span>;
  return (
    <a
      href={prUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={t("topic.openPullRequest")}
      aria-label={`${t("topic.openPullRequest")} #${prNumber}`}
      className={`${look} rounded-md transition-colors hover:bg-pick hover:text-foreground`}
    >
      {words}
    </a>
  );
}
