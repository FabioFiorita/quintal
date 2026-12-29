import { madeWords, useGrouping, useRegrouping } from "@porcelain/client";
import type { Changes } from "@porcelain/contracts";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Button, Notice, Text } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

function Failed({ error }: { error: unknown }) {
  const { t } = useLanguage();
  if (error) return <Failure error={error} />;
  return <Text variant="error">{t("changes.group.failed")}</Text>;
}

export function NotGrouped() {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { group, working, failed, error } = useGrouping(topicId);
  return (
    <Notice
      actions={
        <Button
          size="compact"
          label={t(failed ? "app.retry" : "changes.group")}
          loading={working}
          onPress={group}
        />
      }
    >
      <Text variant="quiet" live>
        {t(working ? "changes.group.working" : "changes.group.body")}
      </Text>
      {failed ? <Failed error={error} /> : null}
    </Notice>
  );
}

export function NewCommits({ changes }: { changes: Changes }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { failed, words, retry } = useRegrouping(t, topicId, changes);
  return (
    <Notice
      actions={
        failed ? <Button size="compact" label={t("app.retry")} onPress={retry} /> : undefined
      }
    >
      <Text variant="quiet" live>
        {words}
      </Text>
    </Notice>
  );
}

export function Maker({ related }: { related: NonNullable<Changes["related"]> }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { groupAgain, working, failed, error } = useGrouping(topicId);
  return (
    <View className="gap-3">
      <Text variant="quiet" live>
        {madeWords(t, related, working)}
      </Text>
      {failed ? <Failed error={error} /> : null}
      <Button
        kind="secondary"
        label={t("changes.group.again")}
        loading={working}
        onPress={groupAgain}
      />
    </View>
  );
}
