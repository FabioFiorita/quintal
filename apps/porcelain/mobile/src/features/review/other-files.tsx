import { otherFiles, useTree } from "@porcelain/client";
import { folderOf, nameOf } from "@porcelain/contracts";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { EmptyState, Icon, Row, Rows, Text } from "../../ui/index.ts";
import type { Review } from "../changes/use-review.ts";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function OtherFiles({ review: { find, groups } }: { review: Review }) {
  const { t } = useLanguage();
  const { topicId, target, prove, beside } = usePlace();
  return (
    <Loaded query={useTree(topicId)}>
      {(paths) => {
        const others = otherFiles(paths, find, groups);
        if (others.length === 0) {
          return groups.length > 0 ? null : <EmptyState title={t("files.notFound")} />;
        }
        return (
          <Rows title={t("files.others")}>
            {others.map((path) => (
              <Row
                key={path}
                label={path}
                selected={beside && target.path === path && !target.from}
                onPress={() => prove({ path })}
              >
                <Icon name="file" size={18} tone="quiet" />
                <View className="flex-1 py-2">
                  <Text lines={1} cut="middle">
                    {nameOf(path)}
                  </Text>
                  <Text variant="quiet" lines={1} cut="head">
                    {folderOf(path)}
                  </Text>
                </View>
              </Row>
            ))}
          </Rows>
        );
      }}
    </Loaded>
  );
}
