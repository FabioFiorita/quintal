import { type LookingAt, lineRange, nameOf, type TopicDetail } from "@porcelain/contracts";
import { shownIn, type Place } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";

export function lookingAt(place: Place, { claims }: TopicDetail): LookingAt {
  const { path, from, to, commit, at } = place;
  switch (shownIn({ ...place, ask: undefined })) {
    case "commit":
      return { commit, path };
    case "path":
      return at ? { path } : { path, startLine: from, endLine: to };
    case "claim": {
      const claim = claims.find(({ id }) => id === place.claim);
      const cited = claim?.citations[(place.cite ?? 1) - 1];
      return {
        claimId: claim?.id,
        path: cited?.path,
        startLine: cited?.startLine,
        endLine: cited?.endLine,
      };
    }
    default:
      return {};
  }
}

export function useLookingWords({ path, startLine, endLine, commit }: LookingAt) {
  const { t } = useLanguage();
  if (commit) return t("ask.lookingAt.commit", { sha: commit.slice(0, 9) });
  if (!path) return undefined;
  const lines = startLine ? `:${lineRange({ startLine, endLine: endLine ?? startLine })}` : "";
  return `${nameOf(path)}${lines}`;
}
