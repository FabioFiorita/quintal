import { describeGroup, type FileGroup } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Button, Glyph, Tray, View, Words } from "../../ui/index.ts";
import { GroupMarks } from "./group-marks.tsx";
import { GroupPart } from "./group-part.tsx";
import type { Review } from "./use-review.ts";

export function GroupTray({ group, review }: { group: FileGroup; review: Review }) {
  const language = useLanguage();
  const { t } = language;
  const { title, summary, state, parts, done } = describeGroup(language, group);
  return (
    <Tray done={done}>
      <View layout="top" gap="small" pad="head">
        <View fill gap="tight">
          <Words
            size={review.byChange ? "regular" : "tiny"}
            face={review.byChange ? "heading" : "mono"}
            tone={done ? "quiet" : "text"}
            heading
          >
            {title}
          </Words>
          {summary ? (
            <Words size="small" tone="quiet">
              {summary}
            </Words>
          ) : null}
          <GroupMarks files={group.every} attached={review.attachedTo(group.key)} />
        </View>
        {done ? <Glyph name="check" size={18} tone="celadon" /> : null}
      </View>
      {parts.map((part) => (
        <GroupPart key={part.key} part={part} review={review} />
      ))}
      <View layout="row" gap="regular" pad="head">
        <View fill>
          <Words size="tiny" tone="quiet">
            {state}
          </Words>
        </View>
        <Button
          kind="secondary"
          size="compact"
          label={t(done ? "changes.unmark" : "changes.group.mark")}
          onPress={() => (done ? review.mark(group.every, false) : review.finish(group))}
        />
      </View>
    </Tray>
  );
}
