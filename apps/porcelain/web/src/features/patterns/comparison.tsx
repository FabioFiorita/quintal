import {
  canFollow,
  type ComparedWay,
  placeIn,
  useComparison,
  usePatternFile,
  useThreadStarter,
  useTokens,
} from "@porcelain/client";
import {
  folderOf,
  nameOf,
  type Pattern,
  type PlaceInCode,
  type Reading,
} from "@porcelain/contracts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@quintal/ui/web";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { Loaded } from "@/features/loaded.tsx";
import { PathLine } from "@/features/proof/banner.tsx";
import { useWide } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { CodeView } from "@/ui/code/code-view.tsx";
import { CopyButton } from "@/ui/copy-button.tsx";
import { ChevronDownIcon, ChevronLeftIcon, MessagesIcon } from "@/ui/icons.ts";
import { usePatternsPlace } from "./place.ts";
import { StartThread } from "./start-thread.tsx";

export function Comparison({ reading, pattern }: { reading: Reading; pattern: Pattern }) {
  const language = useLanguage();
  const { t } = language;
  const wide = useWide();
  const { projectId, way, closePattern } = usePatternsPlace();
  const { data: starter } = useThreadStarter(projectId);
  const [isStarting, start] = useState(false);
  const comparison = useComparison(language, reading, pattern, way);
  const { side, sides, title, openFile, threadTo } = comparison;
  return (
    <section aria-label={pattern.name} className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-start gap-1 px-2 py-2 wide:px-5 wide:py-4">
        {wide ? null : (
          <IconButton label={t("patterns.all")} onClick={closePattern}>
            <ChevronLeftIcon />
          </IconButton>
        )}
        <h2 className="max-w-[64ch] flex-1 font-semibold text-pretty max-wide:pt-1 max-wide:pr-2 wide:text-xl">
          {title}
        </h2>
      </header>
      <div
        className={`grid min-h-0 flex-1 border-t bg-raised wide:grid-rows-[auto_auto_minmax(0,1fr)] ${sides.length > 1 ? "max-wide:grid-rows-[repeat(2,minmax(0,1fr))] max-wide:divide-y wide:grid-cols-2 wide:divide-x" : ""}`}
      >
        {sides.map((one) => (
          <Side
            key={one.way}
            area={reading.area}
            readAt={reading.readAt}
            pattern={pattern}
            shown={one}
            chooses={one === side && pattern.ways.length > 1}
            onFile={(path) => openFile(one.way, path)}
          />
        ))}
      </div>
      <footer className="flex shrink-0 items-center justify-end gap-2 border-t px-3 py-2 wide:px-5">
        <CopyButton
          text={threadTo("look").text}
          copy={t("patterns.copy")}
          copied={t("patterns.copied")}
        />
        {starter ? (
          <>
            <Button compact variant="default" onClick={() => start(true)}>
              <MessagesIcon aria-hidden="true" />
              {t("patterns.thread.start")}
            </Button>
            {isStarting ? (
              <StartThread
                projectId={projectId}
                starter={starter}
                threads={{
                  look: threadTo("look"),
                  match: canFollow(pattern, side.way) ? threadTo("match") : undefined,
                }}
                onClose={() => start(false)}
              />
            ) : null}
          </>
        ) : null}
      </footer>
    </section>
  );
}

function Side({
  area,
  readAt,
  pattern,
  shown,
  chooses,
  onFile,
}: {
  area: string;
  readAt: string;
  pattern: Pattern;
  shown: ComparedWay;
  chooses: boolean;
  onFile: (path: string) => void;
}) {
  const wide = useWide();
  const { projectId } = usePatternsPlace();
  const { way, name, how, reason, path } = shown;
  return (
    <div className="flex min-h-0 min-w-0 flex-col wide:row-span-3 wide:grid wide:grid-rows-subgrid">
      {wide ? (
        <div className="border-b px-4 py-3">
          <h3 className="font-semibold">{name}</h3>
          <p className="text-pretty text-muted-foreground">
            {how}
            {reason ? <span className="text-foreground"> {reason}</span> : null}
          </p>
        </div>
      ) : (
        <WayName pattern={pattern} shown={shown} chooses={chooses} />
      )}
      <PathLine path={path}>
        <FileChoice shown={shown} onFile={onFile} />
      </PathLine>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Loaded query={usePatternFile(projectId, area, readAt, path)}>
          {({ content }) => <Code key={path} place={placeIn(pattern, way, path)} code={content} />}
        </Loaded>
      </div>
    </div>
  );
}

const Code = ({ place, code }: { place: PlaceInCode; code: string }) => (
  <CodeView code={code} tokens={useTokens(place.path, code)} cited={place} />
);

function WayName({
  pattern,
  shown: { way, name, files, reason },
  chooses,
}: {
  pattern: Pattern;
  shown: ComparedWay;
  chooses: boolean;
}) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { pattern: index = 0, openPattern } = usePatternsPlace();
  const row = "flex min-h-11 w-full shrink-0 items-center gap-2 bg-pick px-4 text-left";
  const words = (
    <>
      <span className="truncate font-semibold">{name}</span>
      <span className="ml-auto shrink-0 text-muted-foreground tabular-nums">
        {format(files.length)}
      </span>
    </>
  );
  return (
    <>
      {chooses ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label={t("patterns.another", { way: name })}
                className={row}
              />
            }
          >
            {words}
            <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-96 w-[min(360px,92vw)]">
            <DropdownMenuRadioGroup
              value={String(way)}
              onValueChange={(next: string) => openPattern(index, Number(next))}
            >
              {pattern.ways.map((one, at) => (
                <DropdownMenuRadioItem
                  key={one.name}
                  value={String(at)}
                  closeOnSelect
                  className="min-h-11"
                >
                  <span className="flex-1">{one.name}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {format(one.files.length)}
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <h3 className={`${row} pr-10`}>{words}</h3>
      )}
      {reason ? (
        <p className="shrink-0 border-t px-4 py-2 text-pretty text-muted-foreground">{reason}</p>
      ) : null}
    </>
  );
}

function FileChoice({
  shown: { files, path },
  onFile,
}: {
  shown: ComparedWay;
  onFile: (path: string) => void;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const at = files.findIndex((file) => file.path === path);
  if (files.length === 1 && at === 0) return null;
  const isShared = (name: string) => files.filter((file) => nameOf(file.path) === name).length > 1;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button compact variant="ghost" className="shrink-0 text-muted-foreground" />}
      >
        {at < 0
          ? counts.files(files.length)
          : t("patterns.file", {
              number: counts.format(at + 1),
              total: counts.format(files.length),
            })}
        <ChevronDownIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 w-auto max-w-[min(420px,90vw)]">
        <DropdownMenuRadioGroup value={path} onValueChange={onFile}>
          {files.map((file) => (
            <DropdownMenuRadioItem
              key={file.path}
              value={file.path}
              closeOnSelect
              title={file.path}
              className="font-mono text-xs"
            >
              {isShared(nameOf(file.path))
                ? `${nameOf(folderOf(file.path))}/${nameOf(file.path)}`
                : nameOf(file.path)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
