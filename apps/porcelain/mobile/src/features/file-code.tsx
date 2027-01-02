import { useTokens } from "@porcelain/client";
import { type CitedLines, CodeList, fileItems } from "../ui/index.ts";
import { useCounts } from "./counts.ts";

export function FileCode({
  path,
  code,
  cited,
}: {
  path: string;
  code: string;
  cited?: CitedLines;
}) {
  const { unmodified } = useCounts();
  return (
    <CodeList
      label={path}
      items={fileItems(code, useTokens(path, code), cited, [])}
      gapLabel={unmodified}
    />
  );
}
