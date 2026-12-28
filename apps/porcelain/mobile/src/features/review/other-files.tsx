import { otherFiles, useTree } from "@porcelain/client";
import { folderOf, nameOf } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, Quiet, View, Words } from "../../ui/index.ts";
import type { Review } from "../changes/use-review.ts";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function OtherFiles({ review: { find, groups } }: { review: Review }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  return (
    <Loaded query={useTree(topicId)}>
      {(paths) => {
        const others = otherFiles(paths, find, groups);
        if (others.length === 0) {
          return groups.length > 0 ? null : <Quiet title={t("files.notFound")} />;
        }
        return (
          <View>
            <View pad="side">
              <Words size="tiny" face="strong" tone="quiet" heading>
                {t("files.others")}
              </Words>
            </View>
            {others.map((path) => (
              <OtherFile key={path} path={path} />
            ))}
          </View>
        );
      }}
    </Loaded>
  );
}

function OtherFile({ path }: { path: string }) {
  const { target, prove, beside } = usePlace();
  const selected = beside && target.path === path && !target.from;
  return (
    <Card
      look={selected ? "chosen" : "plain"}
      row
      label={path}
      selected={selected}
      onPress={() => prove({ path })}
    >
      <Glyph name="file" size={18} tone="quiet" />
      <View fill>
        <Words size="small" face="mono" lines={1} cut="middle">
          {nameOf(path)}
        </Words>
        <Words size="tiny" tone="quiet" lines={1} cut="head">
          {folderOf(path)}
        </Words>
      </View>
    </Card>
  );
}
