import {
  changeWords,
  useAskForReview,
  useProjectAccount,
  useUnreviewed,
  useWhenToAsk,
} from "@porcelain/client";
import type { Unreviewed, UnreviewedChange } from "@porcelain/contracts";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useDates } from "@/features/counts.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { ProjectHeader } from "@/features/project-header.tsx";
import { PullRequestLink } from "@/features/pull-request-link.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChoiceCards } from "@/ui/choice-cards.tsx";
import { ChevronsUpDownIcon } from "@/ui/icons.ts";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@/ui/menu.tsx";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";

const route = getRouteApi("/_signedIn/_shell/projects/$projectId/ask");

export function AskPage() {
  const { t } = useLanguage();
  const { projectId } = route.useParams();
  return (
    <div className="flex h-full flex-col">
      <ProjectHeader projectId={projectId} title={t("ask.title")} to="/projects/$projectId/ask" />
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div
          key={projectId}
          className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-5 pb-8 wide:px-6"
        >
          <WhenToAsk projectId={projectId} />
          <WhichAccount projectId={projectId} />
          <Loaded query={useUnreviewed(projectId)}>
            {(found) => <Waiting projectId={projectId} found={found} />}
          </Loaded>
        </div>
      </main>
    </div>
  );
}

function WhenToAsk({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const when = useWhenToAsk(t, projectId);
  if (!when) return null;
  return (
    <Setting title={when.choice.label} body={when.body} error={when.error}>
      <Segments {...when.choice} className="max-w-full self-start" />
    </Setting>
  );
}

function WhichAccount({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const account = useProjectAccount(t, projectId);
  if (!account) return null;
  const { label, value, options, onChange } = account.choice;
  return (
    <Setting title={label} body={account.body} error={account.error}>
      <ChoiceCards
        label={label}
        value={value}
        onChange={onChange}
        choices={options.map((option) => ({ value: option.value, title: option.label }))}
      />
    </Setting>
  );
}

function Setting({
  title,
  body,
  error,
  children,
}: {
  title: string;
  body: string;
  error: unknown;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="font-sans text-sm font-semibold">{title}</h2>
      {children}
      <p className="text-pretty text-muted-foreground">{body}</p>
      {error ? (
        <Notice>
          <Failure error={error} />
        </Notice>
      ) : null}
    </section>
  );
}

function Waiting({
  projectId,
  found: { changes, askedGitHub },
}: {
  projectId: string;
  found: Unreviewed;
}) {
  const { t } = useLanguage();
  return (
    <section aria-label={t("ask.title")} className="flex flex-col gap-3">
      {askedGitHub ? null : <Notice>{t("ask.noGitHub")}</Notice>}
      {changes.length === 0 ? (
        <Quiet title={t("ask.empty")}>
          <p className="text-muted-foreground">{t("ask.empty.body")}</p>
        </Quiet>
      ) : (
        <>
          <p className="text-pretty text-muted-foreground">{t("ask.body")}</p>
          <ul className="divide-y rounded-xl border bg-raised shadow-key">
            {changes.map((change) => (
              <Change key={change.branch} projectId={projectId} change={change} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Change({ projectId, change }: { projectId: string; change: UnreviewedChange }) {
  const { t } = useLanguage();
  const dates = useDates();
  const navigate = useNavigate();
  const [chosen, choose] = useState<string>();
  const { mutateAsync, isPending, error } = useAskForReview(projectId);
  const { branch, title, prNumber, prUrl, draft, createdAt } = change;
  const { threadId, builtBy, choices, action } = changeWords(t, change, chosen);
  const ask = () =>
    void mutateAsync({ branch, threadId }).then(
      ({ topicId }) => navigate({ to: "/topics/$topicId/review", params: { topicId } }),
      () => {},
    );
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-64 flex flex-col items-start gap-0.5">
          <h3 className="text-sm font-semibold text-pretty wrap-anywhere">{title}</h3>
          <p className="flex min-w-0 flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
            {prNumber ? (
              <PullRequestLink topic={{ prNumber, prUrl, prState: null }} merged={false} />
            ) : null}
            {draft ? <span>{t("ask.draft")}</span> : null}
            <span className="truncate font-mono">{branch}</span>
            <span>{dates.day(createdAt)}</span>
          </p>
          {choices.length > 1 ? (
            <Menu>
              <MenuTrigger
                render={
                  <Button
                    compact
                    variant="ghost"
                    aria-label={`${t("ask.thread")}: ${builtBy}`}
                    className="-ml-2.5 max-w-full text-xs font-normal text-muted-foreground"
                  />
                }
              >
                <span className="truncate">{builtBy}</span>
                <ChevronsUpDownIcon aria-hidden="true" className="size-3.5" />
              </MenuTrigger>
              <MenuContent align="start" className="max-w-96">
                <MenuRadioGroup value={threadId} onValueChange={(next: string) => choose(next)}>
                  {choices.map(({ id, name }) => (
                    <MenuRadioItem key={id} value={id} closeOnSelect>
                      {name}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuContent>
            </Menu>
          ) : (
            <p className="text-xs/7 text-muted-foreground">{builtBy}</p>
          )}
        </div>
        <Button compact loading={isPending} onClick={ask}>
          {action}
        </Button>
      </div>
      {error ? (
        <Notice>
          <Failure error={error} />
        </Notice>
      ) : null}
    </li>
  );
}
