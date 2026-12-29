import { isArchived } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { ArchiveButton } from "@/features/archive-button.tsx";
import { LiveNote } from "@/features/live-note.tsx";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { ChevronRightIcon, GitBranchIcon, GitPullRequestIcon } from "@/ui/icons.ts";
import { PullButton } from "./pull-button.tsx";

export function TopicHeader({ detail: { topic, project } }: { detail: TopicDetail }) {
  return (
    <header className="flex h-13 shrink-0 items-center gap-1.5 pr-3 pl-1 undocked:pl-3 wide:gap-2 titlebar-inset:undocked:pl-21">
      <SidebarButton />
      <p
        title={project.repoPath}
        className="hidden shrink-0 items-center gap-2 text-base text-muted-foreground wide:flex"
      >
        <span className="max-w-48 truncate">{project.name}</span>
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-edge" />
      </p>
      <h1 className="truncate text-base font-semibold" title={topic.title}>
        {topic.title}
      </h1>
      <div className="hidden shrink-0 grow items-center gap-3 pl-2 text-muted-foreground wide:flex">
        {topic.branch ? (
          <span className="flex items-center gap-1.5 max-desk:hidden" title={topic.branch}>
            <GitBranchIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="max-w-64 truncate font-mono text-xs">{topic.branch}</span>
          </span>
        ) : null}
        {topic.prNumber && topic.prUrl ? (
          <a
            href={topic.prUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={topic.prTitle ?? undefined}
            className="flex shrink-0 items-center gap-1 rounded-sm hover:text-foreground hover:underline"
          >
            <GitPullRequestIcon aria-hidden="true" className="size-3.5" />
            <span className="font-mono text-xs">#{topic.prNumber}</span>
          </a>
        ) : null}
      </div>
      <span className="flex-1 wide:hidden" />
      <LiveNote />
      <PullButton topic={topic} />
      <ArchiveButton topic={topic} words={isArchived(topic) ? "archive.bringBack" : undefined} />
    </header>
  );
}
