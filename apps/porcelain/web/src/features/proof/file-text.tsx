import { useFile, useTokens } from "@porcelain/client";
import { Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import type { CitedLines } from "@/ui/code/citation.tsx";
import { CodeView } from "@/ui/code/code-view.tsx";

export function FileText({ path, cited }: { path: string; cited?: CitedLines | undefined }) {
  const { topicId } = usePlace();
  return (
    <Loaded query={useFile(topicId, path)}>
      {({ content }) => <FileCode path={path} code={content} cited={cited} />}
    </Loaded>
  );
}

function FileCode({
  path,
  code,
  cited,
}: {
  path: string;
  code: string;
  cited?: CitedLines | undefined;
}) {
  return <CodeView code={code} tokens={useTokens(path, code)} cited={cited} />;
}
