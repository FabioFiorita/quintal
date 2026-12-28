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
      {marks.map(({ kind, words, ids, target }) => (
        <Badge
          key={kind}
          tone={kind === "doubt" || kind === "stale" ? "amber" : "quiet"}
          selected={open !== undefined && ids.includes(open)}
          onClick={() => show({ claim: place.claim, ...target })}
        >
          <MarkIcon kind={kind} />
          {words}
        </Badge>
      ))}
    </p>
  );
}

function MarkIcon({ kind }: Pick<GroupMark, "kind">) {
  if (kind === "doubt" || kind === "stale") return <StatusMark mark={kind} className="size-3.5" />;
  const Icon = icons[kind];
  return <Icon aria-hidden="true" className="size-3.5" />;
}
