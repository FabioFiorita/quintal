import { useFile, useSaveFile, useTopic } from "@porcelain/client";
import { onAnotherBranch, type Claim, type RepoFile } from "@porcelain/contracts";
import { Textarea } from "@quintal/ui/shadcn/textarea";
import { useBlocker } from "@tanstack/react-router";
import { useState } from "react";
import { nameOf } from "@/features/claims/status-words.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { Banner, PathLine } from "@/features/proof/banner.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CodeView } from "@/ui/code/code-view.tsx";
import { Notice, Quiet } from "@/ui/notice.tsx";

const mostToEdit = 200_000;

export function FileProof({ claims }: { claims: readonly Claim[] }) {
  const { t } = useLanguage();
  const { place } = usePlace();
  const { path } = place;
  const claim = claims.find(({ citations }) => citations.some((cited) => cited.path === path));
  if (!path) return <Quiet title={t("files.choose")} />;
  return (
    <div className="flex h-full flex-col">
      <Banner
        why={t(claim ? "proof.file.claim" : "proof.file")}
        title={claim?.title ?? nameOf(path)}
        mark={claim?.status}
      />
      <div className="min-h-0 flex-1">
        <OpenFile key={path} path={path} />
      </div>
    </div>
  );
}

function OpenFile({ path }: { path: string }) {
  const { topicId } = usePlace();
  return <Loaded query={useFile(topicId, path)}>{(file) => <Editable file={file} />}</Loaded>;
}

function Editable({ file }: { file: RepoFile }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { data: detail } = useTopic(topicId);
  const [editing, setEditing] = useState<RepoFile>();
  const topic = detail?.topic;
  const writable = topic != null && topic.worktreePath !== null && !onAnotherBranch(topic);
  const canEdit = writable && file.content.length <= mostToEdit;
  if (editing) return <Editor file={editing} onDone={() => setEditing(undefined)} />;
  return (
    <div className="flex h-full flex-col">
      <PathLine path={file.path}>
        {canEdit ? (
          <Button compact onClick={() => setEditing(file)}>
            {t("files.edit")}
          </Button>
        ) : null}
      </PathLine>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <CodeView path={file.path} code={file.content} />
      </div>
    </div>
  );
}

function Editor({ file: { path, content, hash }, onDone }: { file: RepoFile; onDone: () => void }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const save = useSaveFile(topicId);
  const [text, setText] = useState(content);
  const dirty = text !== content;
  const write = () => save.mutate({ path, content: text, hash }, { onSuccess: onDone });
  useBlocker({
    shouldBlockFn: () => dirty && !window.confirm(t("files.leave")),
    enableBeforeUnload: dirty,
  });
  return (
    <div className="flex h-full flex-col">
      <PathLine path={path}>
        <Button compact variant="ghost" onClick={onDone}>
          {t("files.discardEdit")}
        </Button>
        <Button
          compact
          variant="default"
          disabled={!dirty}
          loading={save.isPending}
          onClick={write}
        >
          {t("files.save")}
        </Button>
      </PathLine>
      {save.isError ? (
        <div className="p-3">
          <Notice>
            <Failure error={save.error} />
          </Notice>
        </div>
      ) : null}
      <Textarea
        aria-label={t("files.editing", { path })}
        spellCheck={false}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== "s" || !(event.metaKey || event.ctrlKey)) return;
          event.preventDefault();
          if (dirty) write();
        }}
        className="min-h-0 flex-1 resize-none rounded-none border-0 bg-paper px-4 py-3 font-mono text-xs leading-5 focus-visible:ring-0 wide:text-sm wide:leading-[22px]"
      />
    </div>
  );
}
