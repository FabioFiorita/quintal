import type { MoveProof, SupportKind } from "../values.pure.ts";

export const losesTests = ({
  supportKind,
  status,
  additions,
  deletions,
  moved,
}: {
  readonly supportKind: SupportKind | null;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
  readonly moved: MoveProof | null;
}) => supportKind === "tests" && !moved && (status === "deleted" || deletions > additions);
