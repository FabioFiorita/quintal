import { isArchived, topicTitle } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { ArchiveButton } from "@/features/archive-button.tsx";
import { LiveNote } from "@/features/live-note.tsx";
import { PullRequestLink } from "@/features/pull-request-link.tsx";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { ChevronRightIcon, GitBranchIcon } from "@/ui/icons.ts";
import { PullButton } from "./pull-button.tsx";

export function TopicHeader({ detail: { topic, project, merged } }: { detail: TopicDetail }) {
  return (
    <header className="flex h-13 shrink-0 items-center gap-1.5 border-b pr-3 pl-4 undocked:pl-3 wide:gap-2 titlebar-inset:undocked:pl-21">
      <SidebarButton />
      <p
        title={project.repoPath}
        className="hidden shrink-0 items-center gap-2 text-base text-muted-foreground wide:flex"
      >
        <span className="max-w-48 truncate">{project.name}</span>
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-edge" />
      </p>
      <h1 className="truncate text-base font-semibold" title={topic.title}>
        {topicTitle(topic)}
      </h1>
      <div className="hidden shrink-0 grow items-center gap-3 pl-2 text-muted-foreground wide:flex">
        {topic.branch ? (
          <span className="flex items-center gap-1.5 max-desk:hidden" title={topic.branch}>
            <GitBranchIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="max-w-64 truncate font-mono text-xs">{topic.branch}</span>
          </span>
        ) : null}
        <PullRequestLink
          topic={topic}
          merged={merged}
          className="h-7 border border-edge bg-raised px-2"
        />
      </div>
      <span className="flex-1 wide:hidden" />
      <LiveNote />
      <PullButton topic={topic} />
      <ArchiveButton topic={topic} words={isArchived(topic) ? "archive.bringBack" : undefined} />
    </header>
  );
}
