import type { TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Glyph, View, Words } from "../../ui/index.ts";

export function TopicTitle({ detail: { topic, project } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const local = project.syncMode === "local_only";
  return (
    <View>
      <Words face="heading" lines={1} heading>
        {topic.title}
      </Words>
      <View layout="row" gap="tight">
        <Glyph name={local ? "lock" : "cloud"} size={12} tone="quiet" />
        <Words size="tiny" tone="quiet" lines={1}>
          {`${t(local ? "sync.local" : "sync.synced")}   ${project.name}${topic.prNumber ? `   #${topic.prNumber}` : ""}`}
        </Words>
      </View>
    </View>
  );
}
