import { fileWords } from "@porcelain/client";
import { type ChangedFile, folderOf, nameOf } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, ReviewCircle, View, Words } from "../../ui/index.ts";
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
    <View layout="row">
      <View fill>
        <Card
          look={selected ? "chosen" : "plain"}
          label={[path, status].filter(Boolean).join(", ")}
          selected={selected}
          onPress={() => prove({ scope: review.scope, path })}
        >
          <View>
            <View layout="row" gap="regular">
              <View fill>
                <Words
                  size="small"
                  face="mono"
                  tone={reviewed ? "quiet" : "text"}
                  lines={1}
                  cut="middle"
                >
                  {nameOf(path)}
                </Words>
              </View>
              {moved === "same" ? null : <LineCounts {...file} />}
            </View>
            <View layout="row" gap="regular">
              <View fill>
                <Words size="tiny" tone="quiet" lines={1} cut="head">
                  {folderOf(path)}
                </Words>
              </View>
              {status ? (
                <Words size="tiny" tone={moved ? "celadon" : "quiet"}>
                  {status}
                </Words>
              ) : null}
            </View>
          </View>
        </Card>
      </View>
      <ReviewCircle
        checked={reviewed}
        label={t("changes.reviewed.file", { path })}
        onPress={() => review.mark([file], !reviewed)}
      />
    </View>
  );
}
