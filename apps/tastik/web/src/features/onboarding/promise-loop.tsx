import { ScenePanel } from "@quintal/onboarding/web";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { starterListWords, starterLists } from "@tastik/client";
import { useLanguage } from "../../language.tsx";
import { useBeats, useLoop } from "../../ui/beats.ts";
import { ListBadge } from "../../ui/list-badge.tsx";
import { Tally } from "../../ui/tally.tsx";
import { StruckText } from "../../ui/struck-text.tsx";
import { tryRow, tryRows } from "./try-list.tsx";

const packing = starterLists.packing;
const beat = 900;
const strokes = packing.items.length;

export function PromiseLoop() {
  const round = useLoop(beat * (strokes + 1) + 2400);
  return (
    <div aria-hidden inert>
      <PackingRound key={round} />
    </div>
  );
}

function PackingRound() {
  const { t } = useLanguage();
  const words = starterListWords(t);
  const beats = useBeats(strokes + 1, beat);
  const ticked = Math.min(beats, strokes);
  return (
    <ScenePanel>
      <div className="flex min-h-10 items-center gap-3">
        <ListBadge glyph={packing.icon} tone={packing.color} />
        <span className="flex-1 truncate font-medium">{words.names.packing}</span>
        <Tally count={beats} className="h-8" />
      </div>
      <ul className={tryRows}>
        {packing.items.map((item, index) => {
          const done = index < ticked;
          return (
            <li key={item} className={tryRow} data-done={done ? "" : undefined}>
              <Checkbox className="size-5" checked={done} />
              <span className="flex-1 truncate">
                <StruckText>{words.items[item]}</StruckText>
              </span>
            </li>
          );
        })}
      </ul>
    </ScenePanel>
  );
}
