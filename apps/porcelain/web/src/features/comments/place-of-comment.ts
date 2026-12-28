import type { ChangedFile, Comment } from "@porcelain/contracts";
import type { Place } from "@/features/topic/place.ts";

export function placeOfComment(
  { id, target }: Comment,
  files: readonly ChangedFile[],
): Place | undefined {
  switch (target.on) {
    case "lines": {
      const file = files.find(({ path, oldPath }) => [path, oldPath].includes(target.path));
      return file && { comment: id, path: file.path };
    }
    case "claim":
      return { comment: id, claim: target.claimId };
    case "evidence":
      return { comment: id, evidence: target.evidenceId };
    case "brief":
      return { comment: id, briefing: "open" };
    case "topic":
      return undefined;
  }
}
