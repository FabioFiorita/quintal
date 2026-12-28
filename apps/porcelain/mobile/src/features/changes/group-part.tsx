import type { DescribedPart } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, ReviewCircle, Rule, View, Words } from "../../ui/index.ts";
import { FileRow } from "./file-row.tsx";
import { LineCounts } from "./line-counts.tsx";
import type { Review } from "./use-review.ts";

export function GroupPart({ part, review }: { part: DescribedPart; review: Review }) {
  const { heading, note, isNamed, isInside, divides, folds, drawn, tone } = part;
  return (
    <View pad={isInside ? "nest" : "none"}>
      {divides || (heading && isNamed) ? <Rule /> : null}
      {heading ? (
        <View pad="side">
          <Words size={isNamed ? "small" : "tiny"} face="strong" tone={isNamed ? "text" : tone}>
            {heading}
          </Words>
          {note ? (
            <Words size="tiny" tone="quiet">
              {note}
            </Words>
          ) : null}
        </View>
      ) : null}
      {folds ? <FoldedRow part={part} review={review} /> : null}
      {drawn.map((file) => (
        <FileRow key={file.path} file={file} review={review} />
      ))}
    </View>
  );
}

function FoldedRow({ part, review }: { part: DescribedPart; review: Review }) {
  const { t } = useLanguage();
  const { words, note, number, stands, files, reviewed } = part;
  return (
    <View layout="row">
      <View fill>
        <Card
          look="plain"
          row
          label={[words, number, note].filter(Boolean).join(", ")}
          open={part.open}
          onPress={() => review.fold(part.key)}
        >
          <Glyph name={part.open ? "down" : "next"} tone="quiet" />
          <View fill>
            <Words
              size="small"
              face={stands ? "strong" : "plain"}
              tone={stands ? "text" : part.tone}
            >
              {words}
            </Words>
            {number ? (
              <Words size="tiny" tone="quiet">
                {number}
              </Words>
            ) : null}
            {note ? (
              <Words size="tiny" tone="quiet">
                {note}
              </Words>
            ) : null}
          </View>
          {part.kind === "moved" ? (
            <Glyph name="shield" size={18} tone="celadon" />
          ) : (
            <LineCounts additions={part.additions} deletions={part.deletions} />
          )}
        </Card>
      </View>
      <ReviewCircle
        checked={reviewed}
        label={t("changes.reviewed.file", { path: words })}
        onPress={() => review.mark(files, !reviewed)}
      />
    </View>
  );
}
