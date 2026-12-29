import { failureWords } from "@porcelain/client";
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
    <div className="animate-in p-6 delay-300 fill-mode-both fade-in">
      <Waiting />
    </div>
  );
}

function Waiting() {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}

export function Failure({ error }: { error: unknown }) {
  const { t } = useLanguage();
  const { word, detail } = failureWords(error);
  return (
    <>
      {t(word)}
      {detail ? (
        <code className="mt-1 block font-mono text-xs wrap-anywhere whitespace-pre-wrap">
          {detail}
        </code>
      ) : null}
    </>
  );
}
