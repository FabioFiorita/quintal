import { refusal } from "@porcelain/client";
import type { DaemonErrorCode } from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import { Skeleton } from "@quintal/ui/shadcn/skeleton";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Notice } from "@/ui/notice.tsx";

export function Loaded<Data>({
  query,
  children,
}: {
  query: UseQueryResult<Data>;
  children: (data: Data) => ReactNode;
}) {
  const { t } = useLanguage();
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return (
      <div className="p-4">
        <Notice
          action={
            <Button compact loading={query.isFetching} onClick={() => void query.refetch()}>
              {t("app.retry")}
            </Button>
          }
        >
          <Failure error={query.error} />
        </Notice>
      </div>
    );
  }
  return (
    <div aria-busy="true" className="flex flex-col gap-3 p-6">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}

const words: Partial<Record<DaemonErrorCode, TranslationKey>> = {
  already_exists: "failure.alreadyExists",
  binary_file: "failure.binary",
  cloud_unavailable: "failure.cloud",
  file_changed: "failure.fileChanged",
  file_too_large: "failure.tooLarge",
  forbidden_path: "failure.forbiddenPath",
  git_failed: "failure.git",
  local_only_project: "failure.localOnly",
  missing_ref: "failure.missingRef",
  no_worktree: "failure.noWorktree",
  not_a_repository: "failure.notRepository",
  not_connected: "failure.notConnected",
  not_found: "failure.notFound",
  nothing_to_send: "failure.nothingToSend",
  wrong_branch: "failure.wrongBranch",
};

export function Failure({ error }: { error: unknown }) {
  const { t } = useLanguage();
  const refused = refusal(error);
  const word = refused && words[refused.error];
  return (
    <>
      {t(word ?? "failure.unknown")}
      {refused?.detail ? (
        <code className="mt-1 block font-mono text-xs wrap-anywhere whitespace-pre-wrap">
          {refused.detail}
        </code>
      ) : null}
    </>
  );
}
