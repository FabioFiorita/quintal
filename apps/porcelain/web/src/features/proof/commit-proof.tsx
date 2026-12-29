import { useCommit } from "@porcelain/client";
import type { CommitDetail } from "@porcelain/contracts";
import { useState } from "react";
import { ProofDiscussion } from "@/features/comments/proof-discussion.tsx";
import { useComments } from "@/features/comments/use-comments.ts";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { useDates } from "@/features/counts.ts";
import { Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { parsePatch } from "@porcelain/contracts/rules";
import { Quiet } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { LineCounts, PathLine } from "./banner.tsx";
import { Hunks, LayoutChoice } from "./file-diff.tsx";

export function CommitProof({ sha }: { sha: string }) {
  const { topicId, place, show } = usePlace();
  return (
    <Loaded query={useCommit(topicId, sha)}>
      {(detail) => (
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-1">
            <CommitChanges
              detail={detail}
              path={place.path}
              onPath={(path) => show({ ...place, path })}
            />
          </div>
          {topicId === sampleTopicId ? null : (
            <OnCommit key={detail.commit.sha} sha={detail.commit.sha} />
          )}
        </div>
      )}
    </Loaded>
  );
}

function OnCommit({ sha }: { sha: string }) {
  const [writing, setWriting] = useState(false);
  return (
    <ProofDiscussion
      comments={useComments().filter(
        ({ target }) => target.on === "topic" && target.commit === sha,
      )}
      target={{ on: "topic", commit: sha }}
      draft={`commit ${sha}`}
      writing={writing}
      onWriting={setWriting}
    />
  );
}

export function CommitChanges({
  detail: { commit, files, patch, tooLarge },
  path: shown,
  onPath,
}: {
  detail: CommitDetail;
  path: string | undefined;
  onPath: (path: string) => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  const file = files.find(({ path }) => path === shown) ?? files[0];
  const hunks = parsePatch(patch).find(({ path }) => path === file?.path)?.hunks ?? [];
  return (
    <div className="flex h-full flex-col">
      <div className="max-h-2/5 shrink-0 overflow-y-auto border-b px-4 pt-3 pb-3.5">
        <p className="flex flex-wrap gap-x-3 text-muted-foreground">
          <span className="font-mono text-xs leading-5">{commit.sha.slice(0, 9)}</span>
          <span>{commit.author}</span>
          <span>{dates.day(commit.authoredAt)}</span>
        </p>
        <h2 className="mt-1 text-xl font-semibold">{commit.subject}</h2>
        {commit.body ? (
          <p className="mt-1.5 text-base whitespace-pre-wrap text-muted-foreground">
            {commit.body}
          </p>
        ) : null}
      </div>
      {files.length > 1 ? (
        <ul
          aria-label={t("commit.files")}
          className="max-h-1/4 shrink-0 overflow-y-auto border-b bg-sunk p-1.5"
        >
          {files.map((changed) => (
            <li key={changed.path}>
              <Row
                selected={changed.path === file?.path}
                onClick={() => onPath(changed.path)}
                className="h-7 items-center gap-3 rounded-md px-2.5 py-0"
              >
                <span className="flex-1 truncate font-mono text-xs">{changed.path}</span>
                <LineCounts {...changed} />
              </Row>
            </li>
          ))}
        </ul>
      ) : null}
      {file ? (
        <>
          <PathLine path={file.path}>
            <LineCounts {...file} />
            <LayoutChoice />
          </PathLine>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {tooLarge ? (
              <Quiet title={t("failure.tooLarge")} />
            ) : (
              <Hunks patched={{ path: file.path, hunks, before: null, after: null }} />
            )}
          </div>
        </>
      ) : (
        <Quiet title={t("commit.empty")} />
      )}
    </div>
  );
}
