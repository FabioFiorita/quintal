import { fileWords } from "@porcelain/client";
import { type ChangedFile, folderOf, nameOf } from "@porcelain/contracts";
import { Pressable, View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Checkbox, Row, StatusText, Text } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { LineCounts } from "./line-counts.tsx";
import type { Review } from "./use-review.ts";

export function FileRow({ file, review }: { file: ChangedFile; review: Review }) {
  const language = useLanguage();
  const { t } = language;
  const { target, prove, beside } = usePlace();
  const { path, reviewed, moved } = file;
  const { status } = fileWords(language, file);
  const selected = beside && target.path === path;
  return (
    <Row selected={selected}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[path, status].filter(Boolean).join(", ")}
        accessibilityState={{ selected }}
        onPress={() => prove({ scope: review.scope, path })}
        className="flex-1 py-2"
      >
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            <Text dimmed={reviewed} lines={1} cut="middle">
              {nameOf(path)}
            </Text>
          </View>
          {moved === "same" ? null : <LineCounts {...file} />}
        </View>
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            <Text variant="quiet" lines={1} cut="head">
              {folderOf(path)}
            </Text>
          </View>
          {status && moved ? <StatusText tone="celadon">{status}</StatusText> : null}
          {status && !moved ? <Text variant="quiet">{status}</Text> : null}
        </View>
      </Pressable>
      <Checkbox
        checked={reviewed}
        label={t("changes.reviewed.file", { path })}
        onChange={(checked) => review.mark([file], checked)}
      />
    </Row>
  );
}
