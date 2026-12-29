import { filesLike, useSampledFile, useTokens } from "@porcelain/client";
import type { ProjectSamples, Sample } from "@porcelain/contracts";
import type { DiffRow } from "@porcelain/contracts/rules";
import { useMediaQuery } from "@quintal/ui/web";
import { useState } from "react";
import { CommentBox } from "@/features/comments/comment-box.tsx";
import { useLineWords } from "@/features/comments/quote.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { PathLine } from "@/features/proof/banner.tsx";
import { useWide } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { IconButton } from "@/ui/button.tsx";
import { useChooseLines, type ChosenLines } from "@/ui/code/choose-lines.ts";
import { CodeView } from "@/ui/code/code-view.tsx";
import type { LineNotes } from "@/ui/code/diff-view.tsx";
import { ChevronLeftIcon } from "@/ui/icons.ts";
import { Segments } from "@/ui/segments.tsx";
import { useSampleComments } from "./kept-comments.ts";
import { useSamplesPlace } from "./place.ts";
import { CommentLine } from "./your-comments.tsx";

interface Shown {
  look: ProjectSamples;
  sample: Sample;
  path: string;
}

export function SampledFile({ look, sample, path }: Shown) {
  const { t } = useLanguage();
  const { projectId, closeFile } = useSamplesPlace();
  const wide = useWide();
  const differs = sample.alike.find((other) => other.path === path)?.differs;
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-11 shrink-0 items-center gap-2 border-b bg-raised px-3 py-1.5 wide:px-4">
        {wide ? null : (
          <IconButton label={t("app.back")} onClick={closeFile} className="-ml-1">
            <ChevronLeftIcon />
          </IconButton>
        )}
        <p className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="shrink-0 font-semibold">{sample.part}</span>
          <span
            className={`truncate ${differs ? "text-amber-ink" : "text-muted-foreground"}`}
            title={differs ?? sample.text}
          >
            {differs ?? sample.text}
          </span>
        </p>
      </div>
      <PathLine path={path} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Loaded query={useSampledFile(projectId, look.area, path)}>
          {({ content }) => <Code look={look} sample={sample} path={path} code={content} />}
        </Loaded>
      </div>
    </div>
  );
}

function Code({ look, sample, path, code }: Shown & { code: string }) {
  const { startLine, endLine } = sample;
  const isSample = sample.path === path;
  return (
    <CodeView
      code={code}
      tokens={useTokens(path, code)}
      cited={isSample ? { startLine, endLine, note: "", tone: "ink" } : undefined}
      notes={useNotes({ look, sample, path })}
    />
  );
}

function useNotes({ look, sample, path }: Shown): LineNotes {
  const { t } = useLanguage();
  const { projectId } = useSamplesPlace();
  const { comments } = useSampleComments(projectId);
  const { choosing, clear } = useChooseLines();
  const { chosen, dragging } = choosing;
  const here = comments.filter((one) => one.path === path && one.headSha === look.headSha);
  return {
    choosing,
    canChoose: () => true,
    label: (line) => t("comment.line", { line: String(line) }),
    shown: [],
    under: ({ after }: DiffRow) => {
      const written = here.filter(({ endLine }) => endLine === after);
      const lines = chosen && !dragging && chosen.endLine === after ? chosen : undefined;
      if (written.length === 0 && !lines) return null;
      return (
        <div className="flex flex-col gap-3 border-y bg-sunk px-3 py-3 text-sm wide:pr-4 wide:pl-15">
          {written.map((comment) => (
            <CommentLine key={comment.id} comment={comment} />
          ))}
          {lines ? (
            <Writing look={look} sample={sample} path={path} lines={lines} onClose={clear} />
          ) : null}
        </div>
      );
    },
  };
}

function Writing({
  look: { area, headSha },
  sample,
  path,
  lines,
  onClose,
}: Shown & { lines: ChosenLines; onClose: () => void }) {
  const { t } = useLanguage();
  const lineWords = useLineWords();
  const touch = useMediaQuery("(pointer: coarse)");
  const { projectId } = useSamplesPlace();
  const { add } = useSampleComments(projectId);
  const alike = filesLike(sample, path);
  const [reach, setReach] = useState<"all" | "one">(alike.length > 0 ? "all" : "one");
  const { startLine, endLine } = lines;
  return (
    <CommentBox
      asks={t("samples.comments.write")}
      draft={`samples ${projectId} ${path}`}
      submit={t("samples.comments.add")}
      saving={false}
      onClose={onClose}
      onSubmit={(body, onDone) => {
        add({
          area,
          part: sample.part,
          headSha,
          path,
          startLine,
          endLine,
          body,
          alike: reach === "all" ? alike : [],
        });
        onDone();
      }}
    >
      <p className="font-medium text-foreground">{lineWords(lines)}</p>
      <p>{t(touch ? "comment.moreLines.touch" : "comment.moreLines")}</p>
      {alike.length > 0 ? (
        <Segments
          label={t("samples.for")}
          value={reach}
          options={[
            { value: "all", label: t("samples.for.all", { number: String(alike.length + 1) }) },
            { value: "one", label: t("samples.for.one") },
          ]}
          onChange={setReach}
          className="mt-2 w-fit"
        />
      ) : null}
    </CommentBox>
  );
}
