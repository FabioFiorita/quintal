import type { DescribedPart } from "@porcelain/client";
import { Pressable, View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Checkbox, Icon, Row, StatusText, Text } from "../../ui/index.ts";
import { FileRow } from "./file-row.tsx";
import { LineCounts } from "./line-counts.tsx";
import type { Review } from "./use-review.ts";

export function GroupPart({ part, review }: { part: DescribedPart; review: Review }) {
  const { heading, note, isNamed, isInside, folds, drawn, tone } = part;
  return (
    <View className={isInside ? "ml-5 border-l border-border" : ""}>
      {heading ? (
        <View className="border-b border-border px-3 py-2">
          {tone === "celadon" && !isNamed ? (
            <StatusText tone="celadon">{heading}</StatusText>
          ) : (
            <Text variant={isNamed ? "label" : "section"}>{heading}</Text>
          )}
          {note ? <Text variant="quiet">{note}</Text> : null}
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
  const { words, note, number, stands, files, reviewed, open, tone } = part;
  return (
    <Row>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[words, number, note].filter(Boolean).join(", ")}
        accessibilityState={{ expanded: open }}
        onPress={() => review.fold(part.key)}
        className="flex-1 flex-row items-center gap-3 py-2"
      >
        <Icon name={open ? "down" : "next"} size={18} tone="quiet" />
        <View className="flex-1">
          {tone === "celadon" && !stands ? (
            <StatusText tone="celadon">{words}</StatusText>
          ) : (
            <Text variant={stands ? "label" : "quiet"}>{words}</Text>
          )}
          {number ? <Text variant="quiet">{number}</Text> : null}
          {note ? <Text variant="quiet">{note}</Text> : null}
        </View>
        {part.kind === "moved" ? (
          <Icon name="shield" size={18} color="accent-celadon-ink" />
        ) : (
          <LineCounts additions={part.additions} deletions={part.deletions} />
        )}
      </Pressable>
      <Checkbox
        checked={reviewed}
        label={t("changes.reviewed.file", { path: words })}
        onChange={(checked) => review.mark(files, checked)}
      />
    </Row>
  );
}
