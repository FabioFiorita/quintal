import { type Attached, groupMarks } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Badge, View } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";

const glyphs = {
  doubt: "alert",
  stale: "recheck",
  proven: "claims",
  unchecked: "unchecked",
  video: "play",
  picture: "picture",
  metric: "timer",
} as const;

export function GroupMarks({ attached }: { attached: Attached }) {
  const { prove } = usePlace();
  const marks = groupMarks(useLanguage(), attached);
  if (marks.length === 0) return null;
  return (
    <View layout="wrap" gap="small">
      {marks.map(({ kind, asks, words, target }) => (
        <Badge
          key={kind}
          glyph={glyphs[kind]}
          tone={asks ? "amber" : "quiet"}
          label={words}
          onPress={() => prove(target)}
        />
      ))}
    </View>
  );
}
