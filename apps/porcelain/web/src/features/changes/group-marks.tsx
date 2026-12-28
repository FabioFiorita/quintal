import { type Attached, type GroupMark, groupMarks } from "@porcelain/client";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Badge } from "@/ui/badge.tsx";
import { ImageIcon, PlayIcon, TimerIcon } from "@/ui/icons.ts";
import { StatusMark } from "@/ui/status-mark.tsx";

const icons = { video: PlayIcon, picture: ImageIcon, metric: TimerIcon };

export function GroupMarks({ attached }: { attached: Attached }) {
  const { place, show } = usePlace();
  const marks = groupMarks(useLanguage(), attached);
  const shows = shownIn(place);
  const open = shows === "claim" || shows === "evidence" ? place[shows] : undefined;
  if (marks.length === 0) return null;
  return (
    <p className="mt-1.5 flex flex-wrap gap-1.5">
      {marks.map(({ kind, asks, words, ids, target }) => (
        <Badge
          key={kind}
          tone={asks ? "amber" : "quiet"}
          selected={open !== undefined && ids.includes(open)}
          onClick={() => show(target)}
        >
          <MarkIcon kind={kind} />
          {words}
        </Badge>
      ))}
    </p>
  );
}

function MarkIcon({ kind }: Pick<GroupMark, "kind">) {
  if (kind === "video" || kind === "picture" || kind === "metric") {
    const Icon = icons[kind];
    return <Icon aria-hidden="true" className="size-3.5" />;
  }
  return <StatusMark mark={kind} className="size-3.5" />;
}
