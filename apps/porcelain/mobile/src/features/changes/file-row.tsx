import { type ChangedFile, type ChangeScope, folderOf, nameOf } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, ReviewCircle, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { LineCounts } from "./line-counts.tsx";
import type { Review } from "./use-review.ts";

const kinds = {
  added: "changes.added",
  untracked: "changes.untracked",
  deleted: "changes.deleted",
  renamed: "changes.renamed",
} as const;

export function FileRow({
  file,
  scope,
  review,
}: {
  file: ChangedFile;
  scope: ChangeScope;
  review: Review;
}) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
  const { path, status, reviewed } = file;
  const selected = beside && target.path === path;
  return (
    <View layout="row">
      <View fill>
        <Card
          look={selected ? "chosen" : "plain"}
          label={path}
          selected={selected}
          onPress={() => prove({ scope, path })}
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
              <LineCounts {...file} />
            </View>
            <View layout="row" gap="regular">
              <View fill>
                <Words size="tiny" tone="quiet" lines={1} cut="head">
                  {folderOf(path)}
                </Words>
              </View>
              {file.supporting && review.supporting > 0 && review.order !== "related" ? (
                <Words size="tiny" tone="quiet">
                  {t("changes.supporting")}
                </Words>
              ) : null}
              {status === "modified" ? null : (
                <Words size="tiny" tone="quiet">
                  {t(kinds[status])}
                </Words>
              )}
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
