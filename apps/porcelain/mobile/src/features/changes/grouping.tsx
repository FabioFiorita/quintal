import { madeWords, useGrouping, useRegrouping } from "@porcelain/client";
import type { Changes } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Button, Note, Spinning, View, Words } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

function Failed({ error }: { error: unknown }) {
  const { t } = useLanguage();
  return (
    <Note>
      {error ? <Failure error={error} /> : <Words size="small">{t("changes.group.failed")}</Words>}
    </Note>
  );
}

export function NotGrouped() {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { group, working, failed, error } = useGrouping(topicId);
  return (
    <View gap="small">
      <View layout="row" gap="regular" ground="sunk" pad="all">
        <View fill>
          <Words size="small" tone="quiet" live>
            {t(working ? "changes.group.working" : "changes.group.body")}
          </Words>
        </View>
        <Button
          size="compact"
          label={t(failed ? "app.retry" : "changes.group")}
          loading={working}
          onPress={group}
        />
      </View>
      {failed ? <Failed error={error} /> : null}
    </View>
  );
}

export function NewCommits({ changes }: { changes: Changes }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { failed, words, retry } = useRegrouping(t, topicId, changes);
  if (failed) {
    return (
      <Note action={<Button size="compact" label={t("app.retry")} onPress={retry} />}>
        <Words size="small">{words}</Words>
      </Note>
    );
  }
  return (
    <View layout="row" gap="small" pad="side">
      <Spinning />
      <View fill>
        <Words size="small" tone="quiet" live>
          {words}
        </Words>
      </View>
    </View>
  );
}

export function Maker({ related }: { related: NonNullable<Changes["related"]> }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { groupAgain, working, failed, error } = useGrouping(topicId);
  return (
    <>
      <View layout="row" gap="regular">
        <View fill>
          <Words size="small" tone="quiet" live>
            {madeWords(t, related, working)}
          </Words>
        </View>
        <Button
          kind="secondary"
          size="compact"
          label={t("changes.group.again")}
          loading={working}
          onPress={groupAgain}
        />
      </View>
      {failed ? <Failed error={error} /> : null}
    </>
  );
}
