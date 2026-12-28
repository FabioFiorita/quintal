import type { SupportKind } from "../values.pure.ts";

export const losesTests = ({
  supportKind,
  status,
  additions,
  deletions,
}: {
  readonly supportKind: SupportKind | null;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
}) => supportKind === "tests" && (status === "deleted" || deletions > additions);
