import { useFile, useTokens } from "@porcelain/client";
import { CodeList, fileItems, type CitedLines } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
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
  return (
    <CodeList
      key={`${path} ${cited?.startLine}`}
      label={path}
      items={fileItems(code, useTokens(path, code), cited)}
      gapLabel={unmodified}
      room={room}
    />
  );
}
