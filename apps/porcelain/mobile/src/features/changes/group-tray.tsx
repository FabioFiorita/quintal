import { type Attached, describeGroup, type FileGroup } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Button, Card, Glyph, Tray, View, Words } from "../../ui/index.ts";
import { ClaimList } from "../claims/claim-list.tsx";
import { EvidenceList } from "../evidence/evidence-list.tsx";
import { FileRow } from "./file-row.tsx";
import { LineCounts } from "./line-counts.tsx";
import type { Review } from "./use-review.ts";

const headingTones = { first: "celadon", tests: "amber" } as const;

export function GroupTray({
  group,
  attached: { claims, evidence },
  review,
}: {
  group: FileGroup;
  attached: Attached;
  review: Review;
}) {
  const language = useLanguage();
  const { t } = language;
  const { title, summary, state, hidden, parts, done } = describeGroup(language, group);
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
        </View>
        {done ? <Glyph name="check" size={18} tone="celadon" /> : null}
      </View>
      <ClaimList claims={claims} />
      <EvidenceList evidence={evidence} />
      {parts.map((part) => {
        const tone = part.kind in headingTones ? headingTones[part.kind as "first"] : "quiet";
        return (
          <View key={part.key}>
            {part.heading ? (
              <View pad="side">
                <Words size="tiny" face="strong" tone={tone}>
                  {part.heading}
                </Words>
              </View>
            ) : null}
            {part.folds ? (
              <Card
                look="plain"
                row
                label={part.words}
                open={part.open}
                onPress={() => review.fold(part.key)}
              >
                <Glyph name={part.open ? "down" : "next"} tone="quiet" />
                <View fill>
                  <Words size="small" tone={part.kind === "tests" ? "amber" : "quiet"}>
                    {part.words}
                  </Words>
                </View>
                <LineCounts additions={part.additions} deletions={part.deletions} />
              </Card>
            ) : null}
            {part.drawn.map((file) => (
              <FileRow key={file.path} file={file} review={review} />
            ))}
          </View>
        );
      })}
      <View layout="row" gap="regular" pad="head">
        <View fill>
          <Words size="tiny" tone="quiet">
            {state}
          </Words>
          {hidden ? (
            <Words size="tiny" tone="quiet">
              {hidden}
            </Words>
          ) : null}
        </View>
        <Button
          kind="secondary"
          size="compact"
          label={t(done ? "changes.unmark" : "changes.group.mark")}
          onPress={() => (done ? review.mark(group.inReview, false) : review.finish(group))}
        />
      </View>
    </Tray>
  );
}
