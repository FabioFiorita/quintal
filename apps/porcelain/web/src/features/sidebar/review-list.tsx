import {
  inbox,
  useArchiveAll,
  useComputers,
  useJustArchived,
  useLiveUpdates,
  useProjects,
  useTopics,
} from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import { Kbd } from "@quintal/ui/shadcn/kbd";
import { SidebarContent, SidebarFooter, SidebarGroupLabel } from "@quintal/ui/shadcn/sidebar";
import { AppUpdateButton } from "@quintal/desktop/web";
import { Link, useParams, useRouteContext } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useOpenAccount } from "@/features/account/account-window.tsx";
import { AccountRow } from "@/features/account/account.tsx";
import type { AccountSection } from "@/features/account/sections.ts";
import { useCounts } from "@/features/counts.ts";
import { HandOver } from "@/features/hand-over.tsx";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { useShortcutHint } from "@/ui/hooks/use-shortcut.ts";
import { useKept } from "@/ui/hooks/use-kept.ts";
import {
  ArchiveIcon,
  ChevronRightIcon,
  FileCodeIcon,
  GitPullRequestIcon,
  MonitorIcon,
  PanelLeftIcon,
  PreferencesIcon,
  SearchIcon,
  XIcon,
} from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { StatusDot } from "@/ui/status-dot.tsx";
import { useDock, useSidebarFits } from "./dock.ts";
import { useOpenSearch, useSearchKeys } from "./jump.tsx";
import { useChosenProject, useHasRail, useProjectInView } from "./listed.ts";
import { ReviewRow } from "./review-row.tsx";

type Leave = { onLeave?: (() => void) | undefined };

export function ReviewList({ onLeave }: Leave) {
  const { t } = useLanguage();
  const { chosen } = useChosenProject();
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div
        data-titlebar=""
        className={`flex h-13 shrink-0 items-center gap-2 pr-2 pl-4 ${useHasRail() ? "titlebar-inset:pl-11" : "titlebar-inset:pl-23"}`}
      >
        <h2 title={chosen?.repoPath} className="flex-1 truncate text-base font-semibold">
          {chosen?.name ?? t("sidebar.title")}
        </h2>
        <Close onLeave={onLeave} />
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-b px-3 pb-3">
        <SearchButton onLeave={onLeave} />
        <div className="flex flex-col">
          <ProjectLink
            to="/projects/$projectId/ask"
            title={t("ask.title")}
            icon={GitPullRequestIcon}
            onLeave={onLeave}
          />
          <ProjectLink
            to="/projects/$projectId/samples"
            title={t("samples.title")}
            icon={FileCodeIcon}
            onLeave={onLeave}
          />
        </div>
      </div>
      <Loaded query={useTopics()}>
        {(topics) => (
          <Reviews
            topics={chosen ? topics.filter(({ projectId }) => projectId === chosen.id) : topics}
            onLeave={onLeave}
          />
        )}
      </Loaded>
      <Footer onLeave={onLeave} />
    </div>
  );
}

function Close({ onLeave }: Leave) {
  const { t } = useLanguage();
  const { toggle } = useDock();
  const fits = useSidebarFits();
  const { text, ariaKeyshortcuts } = useShortcutHint("mod+b");
  if (onLeave) {
    return (
      <IconButton label={t("app.close")} onClick={onLeave}>
        <XIcon />
      </IconButton>
    );
  }
  if (!fits) return null;
  const label = t("sidebar.hide");
  return (
    <IconButton
      label={label}
      tooltip={`${label} (${text})`}
      aria-keyshortcuts={ariaKeyshortcuts}
      onClick={toggle}
    >
      <PanelLeftIcon />
    </IconButton>
  );
}

function SearchButton({ onLeave }: Leave) {
  const { t } = useLanguage();
  const open = useOpenSearch();
  const { text, ariaKeyshortcuts } = useSearchKeys();
  return (
    <button
      type="button"
      aria-keyshortcuts={ariaKeyshortcuts}
      onClick={() => {
        onLeave?.();
        open();
      }}
      className="flex h-8 w-full items-center gap-2 rounded-md border bg-raised pr-1.5 pl-2 text-muted-foreground transition-colors hover:text-foreground max-wide:h-10"
    >
      <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="flex-1 truncate text-left">{t("sidebar.search")}</span>
      <Kbd aria-hidden="true" className="bg-pick max-wide:hidden">
        {text}
      </Kbd>
    </button>
  );
}

function ProjectLink({
  to,
  title,
  icon: Icon,
  onLeave,
}: Leave & {
  to: "/projects/$projectId/ask" | "/projects/$projectId/samples";
  title: string;
  icon: typeof FileCodeIcon;
}) {
  const projectId = useProjectInView();
  if (!projectId) return null;
  return (
    <Link
      to={to}
      params={{ projectId }}
      onClick={onLeave}
      className="flex h-8 items-center gap-2 rounded-md pr-1.5 pl-2 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground aria-[current=page]:bg-pick aria-[current=page]:text-foreground max-wide:h-10"
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className="flex-1 truncate">{title}</span>
    </Link>
  );
}

function Reviews({ topics, onLeave }: Leave & { topics: readonly ListedTopic[] }) {
  const { t } = useLanguage();
  const fits = useSidebarFits();
  const names = new Map((useProjects().data ?? []).map(({ id, name }) => [id, name]));
  const [justArchived, setJustArchived] = useJustArchived();
  const { chosen } = useChosenProject();
  const { open, merged, archived } = inbox(topics, justArchived);
  const rows = (shown: readonly ListedTopic[]) => (
    <ul>
      {shown.map((topic) => (
        <ReviewRow
          key={topic.id}
          topic={topic}
          project={chosen || names.size < 2 ? undefined : names.get(topic.projectId)}
          justArchived={topic.id === justArchived}
          onArchive={() => setJustArchived(topic.id)}
          onOpen={onLeave}
        />
      ))}
    </ul>
  );
  return (
    <SidebarContent className="gap-0 overscroll-contain">
      <nav aria-label={t("sidebar.title")}>
        {topics.length === 0 ? (
          <div className="flex flex-col gap-2 p-4">
            <p className={fits ? "text-muted-foreground" : "font-semibold"}>{t("home.none")}</p>
            {fits ? null : <HandOver onLeave={onLeave} />}
          </div>
        ) : null}
        {open.length > 0 ? rows(open) : null}
        {merged.length > 0 ? <Merged topics={merged}>{rows(merged)}</Merged> : null}
        {archived.length > 0 ? <Archived topics={archived} rows={rows} /> : null}
      </nav>
    </SidebarContent>
  );
}

function Merged({ topics, children }: { topics: readonly ListedTopic[]; children: ReactNode }) {
  const { t } = useLanguage();
  const { mutate, isPending, error } = useArchiveAll();
  const title = t("sidebar.merged");
  return (
    <section aria-label={title}>
      <SidebarGroupLabel className="sticky top-0 z-10 h-10 justify-between rounded-none border-b bg-sidebar pr-2 pl-4 text-muted-foreground">
        <h3>{title}</h3>
        <Button
          compact
          variant="ghost"
          loading={isPending}
          onClick={() => mutate(topics.map(({ id }) => id))}
        >
          {t("archive.all")}
        </Button>
      </SidebarGroupLabel>
      {error ? (
        <Notice className="rounded-none">
          <Failure error={error} />
        </Notice>
      ) : null}
      {children}
    </section>
  );
}

function Archived({
  topics,
  rows,
}: {
  topics: readonly ListedTopic[];
  rows: (shown: readonly ListedTopic[]) => ReactNode;
}) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { topicId } = useParams({ strict: false });
  const [kept, keep] = useKept("porcelain.archive", ["closed", "open"]);
  const isOpen = kept === "open";
  return (
    <Collapsible open={isOpen} onOpenChange={(next) => keep(next ? "open" : "closed")}>
      <CollapsibleTrigger className="group flex h-9 w-full items-center gap-2 border-b px-4 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-foreground max-wide:h-11">
        <ArchiveIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="flex-1 truncate">{t("archive.title")}</span>
        <span className="tabular-nums">{format(topics.length)}</span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>{rows(topics)}</CollapsibleContent>
      {isOpen ? null : rows(topics.filter(({ id }) => id === topicId))}
    </Collapsible>
  );
}

function Footer({ onLeave }: Leave) {
  const { t } = useLanguage();
  const { appUpdates } = useRouteContext({ from: "__root__" });
  const openAccount = useOpenAccount();
  const open = (section: AccountSection) => {
    onLeave?.();
    openAccount(section);
  };
  return (
    <SidebarFooter className="gap-0 border-t p-2">
      <Connection />
      <div className="flex items-center gap-1">
        <AccountRow
          onAccount={() => open("profile")}
          shortcuts={[
            {
              label: t("account.computers"),
              icon: <MonitorIcon />,
              onSelect: () => open("computers"),
            },
            {
              label: t("settings.preferences"),
              icon: <PreferencesIcon />,
              onSelect: () => open("preferences"),
            },
          ]}
        />
        {appUpdates ? <AppUpdateButton updates={appUpdates} /> : null}
      </div>
    </SidebarFooter>
  );
}

function Connection() {
  const { t } = useLanguage();
  const lost = useLiveUpdates() === "lost";
  const { data: computers } = useComputers();
  return (
    <div
      role="status"
      className="flex min-w-0 flex-wrap items-center gap-x-3 px-2 text-xs text-muted-foreground not-empty:pt-1 not-empty:pb-2"
    >
      {lost ? (
        <p className="flex items-center gap-2 text-amber-ink">
          <StatusDot tone="waiting" />
          {t("connection.lost")}
        </p>
      ) : (
        computers?.map(({ id, name, online }) => (
          <p key={id} className="flex min-w-0 items-center gap-2">
            <StatusDot tone={online ? "good" : "quiet"} />
            <span className="truncate">{name}</span>
            <span className="sr-only">{t(online ? "account.online" : "account.offline")}</span>
          </p>
        ))
      )}
    </div>
  );
}
