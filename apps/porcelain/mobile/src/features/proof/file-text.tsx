import { useFile, useTokens } from "@porcelain/client";
import { CodeList, fileItems, type CitedLines } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { useLineNotes } from "../comments/line-notes.ts";
import { Loaded } from "../loaded.tsx";

export function FileText({
  topicId,
  path,
  cited,
  room,
}: {
  topicId: string;
  path: string;
  cited: CitedLines | undefined;
  room: boolean;
}) {
  return (
    <Loaded query={useFile(topicId, path)}>
      {({ content }) => <Code path={path} code={content} cited={cited} room={room} />}
    </Loaded>
  );
}

function Code({
  path,
  code,
  cited,
  room,
}: {
  path: string;
  code: string;
  cited: CitedLines | undefined;
  room: boolean;
}) {
  const { unmodified } = useCounts();
  const { notes, list } = useLineNotes({ path, hunks: [], before: null, after: code }, "topic");
  return (
    <CodeList
      key={`${path} ${cited?.startLine} ${list.at}`}
      label={path}
      items={fileItems(code, useTokens(path, code), cited, notes)}
      gapLabel={unmodified}
      room={room}
      {...list}
    />
  );
}
