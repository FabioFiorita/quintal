import { useProjectCommit, useProjects } from "@porcelain/client";
import type { Project } from "@porcelain/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { Loaded } from "@/features/loaded.tsx";
import { LiveNote } from "@/features/live-note.tsx";
import { NotFoundPage } from "@/features/problem-pages.tsx";
import { BannerRow } from "@/features/proof/banner.tsx";
import { CommitChanges } from "@/features/proof/commit-proof.tsx";
import { Shell } from "@/features/proof/shell.tsx";
import { SidebarButton } from "@/features/sidebar/sidebar-button.tsx";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { Split } from "@/ui/split.tsx";
import { Conversation } from "./conversation.tsx";
import { ProjectFile } from "./project-file.tsx";
import { NewConversation } from "./new-conversation.tsx";
import type { Source } from "./sources.tsx";

const route = getRouteApi("/projects/$projectId/ask");

export function ProjectPage() {
  const { projectId } = route.useParams();
  return (
    <Loaded query={useProjects()}>
      {(projects) => {
        const project = projects.find(({ id }) => id === projectId);
        return project ? <AboutProject key={project.id} project={project} /> : <NotFoundPage />;
      }}
    </Loaded>
  );
}

function AboutProject({ project: { id, name, repoPath } }: { project: Project }) {
  const { t } = useLanguage();
  const opened = route.useSearch();
  const navigate = route.useNavigate();
  const wide = useTwoPanes();
  const open = (source: Source) => void navigate({ search: source });
  const { path, from: startLine, to: endLine, at, commit } = opened;
  const lookingAt = commit ? { commit, path } : at ? { path } : { path, startLine, endLine };
  const covered = !wide && Boolean(path ?? commit);
  const source = (
    <Opened
      projectId={id}
      source={opened}
      onOpen={open}
      onBack={wide ? undefined : () => open({})}
    />
  );
  const page = (
    <main className="h-full overflow-hidden border-t bg-paper wide:rounded-xl wide:border wide:shadow-pane">
      <Conversation projectId={id} lookingAt={lookingAt} opened={opened} onOpen={open} />
    </main>
  );
  return (
    <div className="relative h-full">
      <div className={`flex h-full flex-col ${covered ? "invisible" : ""}`}>
        <header className="flex h-13 shrink-0 items-center gap-2 pr-3 pl-1 undocked:pl-3 titlebar-inset:undocked:pl-21">
          <SidebarButton />
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold" title={repoPath}>
            {t("ask.about", { project: name })}
          </h1>
          <LiveNote />
          <NewConversation projectId={id} />
        </header>
        <div className="min-h-0 flex-1 wide:pr-2 wide:pb-2">
          {wide ? (
            <Split
              label={t("topic.resize")}
              left={page}
              right={
                <aside
                  aria-label={t("ask.source")}
                  className="h-full overflow-hidden rounded-xl border bg-paper shadow-pane"
                >
                  {source}
                </aside>
              }
            />
          ) : (
            page
          )}
        </div>
      </div>
      {covered ? <div className="absolute inset-0 bg-paper">{source}</div> : null}
    </div>
  );
}

function Opened({
  projectId,
  source: { path, commit, ...lines },
  onOpen,
  onBack,
}: {
  projectId: string;
  source: Source;
  onOpen: (source: Source) => void;
  onBack: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const banner = (title: string) => (
    <BannerRow
      why={t("proof.answer")}
      title={title}
      back={onBack && { label: t("ask.back"), onClick: onBack }}
    />
  );
  if (commit) {
    return (
      <Shell banner={banner(t("proof.commit"))}>
        <ProjectCommit
          projectId={projectId}
          sha={commit}
          path={path}
          onPath={(next) => onOpen({ commit, path: next })}
        />
      </Shell>
    );
  }
  if (!path) {
    return (
      <div className="flex h-full">
        <Quiet title={t("ask.opensHere")} />
      </div>
    );
  }
  return (
    <Shell banner={banner(path)}>
      <ProjectFile projectId={projectId} path={path} {...lines} />
    </Shell>
  );
}

function ProjectCommit({
  projectId,
  sha,
  path,
  onPath,
}: {
  projectId: string;
  sha: string;
  path: string | undefined;
  onPath: (path: string) => void;
}) {
  return (
    <Loaded query={useProjectCommit(projectId, sha)}>
      {(detail) => <CommitChanges detail={detail} path={path} onPath={onPath} />}
    </Loaded>
  );
}
