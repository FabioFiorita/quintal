import {
  changeWords,
  useAskForReview,
  useWithoutReview,
  type WithoutReview as Waiting,
} from "@porcelain/client";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import { useNavigate } from "@tanstack/react-router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@quintal/ui/web";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { PullRequestLink } from "@/features/pull-request-link.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon, ChevronsUpDownIcon, GitPullRequestIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { useChosenProject, useHasRail, useWithoutReviewRow } from "./listed.ts";

export function WithoutReview({ onLeave }: { onLeave?: (() => void) | undefined }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { chosen } = useChosenProject();
  const namesProject = useHasRail() && !chosen;
  const { waiting, missesGitHub } = useWithoutReview(chosen?.id);
  const [open, setOpen] = useWithoutReviewRow();
  if (waiting.length === 0) return null;
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="group flex h-10 w-full items-center gap-2 border-b px-4 text-left text-muted-foreground transition-colors hover:bg-hover hover:text-foreground max-wide:h-11">
        <GitPullRequestIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="flex-1 truncate">{t("ask.without")}</span>
        <span className="text-xs tabular-nums">{format(waiting.length)}</span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        {missesGitHub ? <Notice className="rounded-none">{t("ask.noGitHub")}</Notice> : null}
        <ul aria-label={t("ask.without")}>
          {waiting.map((one) => (
            <Change
              key={`${one.project.id} ${one.change.branch}`}
              waiting={one}
              namesProject={namesProject}
              onLeave={onLeave}
            />
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

function Change({
  waiting: { project, change },
  namesProject,
  onLeave,
}: {
  waiting: Waiting;
  namesProject: boolean;
  onLeave: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [chosen, choose] = useState<string>();
  const { mutateAsync, isPending, error } = useAskForReview(project.id);
  const { branch, title, prNumber, prUrl, draft } = change;
  const { threadId, builtBy, choices, action } = changeWords(t, change, chosen);
  const ask = () =>
    void mutateAsync({ branch, threadId }).then(
      ({ topicId }) => {
        onLeave?.();
        void navigate({ to: "/topics/$topicId/review", params: { topicId } });
      },
      () => {},
    );
  return (
    <li className="flex flex-col gap-0.5 border-b bg-sunk px-4 py-2.5">
      <div className="flex h-5 items-center gap-2 pl-6 text-xs text-muted-foreground max-wide:h-7">
        {namesProject ? <span className="truncate">{project.name}</span> : null}
        {draft ? <span className="shrink-0">{t("ask.draft")}</span> : null}
        {prNumber ? (
          <PullRequestLink
            topic={{ prNumber, prUrl, prState: null }}
            merged={false}
            className={`h-6 px-1 max-wide:h-9 ${namesProject ? "-mr-1 ml-auto" : "order-first -ml-1"}`}
          />
        ) : (
          <span
            title={branch}
            className={`truncate font-mono ${namesProject ? "ml-auto max-w-1/2" : "order-first"}`}
          >
            {branch}
          </span>
        )}
      </div>
      <p title={title} className="line-clamp-3 pl-6 leading-5 wrap-anywhere">
        {title}
      </p>
      {choices.length > 1 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                compact
                variant="ghost"
                aria-label={`${t("ask.thread")}: ${builtBy}`}
                className="ml-3.5 max-w-[calc(100%-0.875rem)] self-start text-xs font-normal text-muted-foreground"
              />
            }
          >
            <span className="truncate">{builtBy}</span>
            <ChevronsUpDownIcon aria-hidden="true" className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-w-96">
            <DropdownMenuRadioGroup value={threadId} onValueChange={(next: string) => choose(next)}>
              {choices.map(({ id, name }) => (
                <DropdownMenuRadioItem key={id} value={id} closeOnSelect>
                  {name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <div className="pt-1 pl-6">
        <Button compact loading={isPending} aria-label={`${action}: ${title}`} onClick={ask}>
          {action}
        </Button>
      </div>
      {error ? (
        <Notice className="mt-1">
          <Failure error={error} />
        </Notice>
      ) : null}
    </li>
  );
}
