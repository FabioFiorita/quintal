import { useProjectFile } from "@porcelain/client";
import { Loaded } from "@/features/loaded.tsx";
import { PathLine } from "@/features/proof/banner.tsx";
import { FileCode } from "@/features/proof/file-text.tsx";
import { useLanguage } from "@/language.tsx";
import type { Source } from "./sources.tsx";

export function ProjectFile({
  projectId,
  path,
  from,
  to,
  at,
}: Omit<Source, "commit"> & { projectId: string; path: string }) {
  const { t } = useLanguage();
  const cited = from
    ? { startLine: from, endLine: to ?? from, note: "", tone: "celadon" as const }
    : undefined;
  return (
    <div className="flex h-full flex-col">
      <PathLine path={path} />
      {at ? (
        <p className="shrink-0 border-b bg-sunk px-4 py-1.5 text-xs text-muted-foreground">
          {t("ask.answeredFrom", { sha: at.slice(0, 9) })}
        </p>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Loaded query={useProjectFile(projectId, path, at)}>
          {({ content }) => <FileCode key={path} path={path} code={content} cited={cited} />}
        </Loaded>
      </div>
    </div>
  );
}
