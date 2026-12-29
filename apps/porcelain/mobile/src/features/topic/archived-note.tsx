import type { Topic } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Badge, Glyph, IconPress, View, Words } from "../../ui/index.ts";
import { useArchiving } from "../archive.ts";

export function ArchiveIcon({ topic }: { topic: Topic }) {
  const { t } = useLanguage();
  const { working, failed, does, glyph, change } = useArchiving(topic);
  return (
    <IconPress
      glyph={glyph}
      label={failed ? `${t("app.retry")}: ${does}` : does}
      loading={working}
      onPress={change}
    />
  );
}

export function ArchivedNote({ topic }: { topic: Topic }) {
  const { t } = useLanguage();
  const { archived, working, failed, does, glyph, change } = useArchiving(topic);
  if (!archived) return null;
  return (
    <View layout="row" gap="small" pad="all">
      <Glyph name="archive" tone="quiet" />
      <View fill>
        <Words size="small" tone="quiet" live>
          {t("archive.done")}
        </Words>
      </View>
      <Badge
        glyph={glyph}
        tone={failed ? "amber" : "quiet"}
        label={failed ? t("app.retry") : does}
        loading={working}
        onPress={change}
      />
    </View>
  );
}
