import { madeWords, useGrouping } from "@porcelain/client";
import type { Changes } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Button, Note, View, Words } from "../../ui/index.ts";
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

export function Maker({ related }: { related: NonNullable<Changes["related"]> }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { groupAgain, working, failed, error } = useGrouping(topicId);
  const words = madeWords(t, related, working);
  const again = (
    <Button
      kind={related.current ? "secondary" : "primary"}
      size="compact"
      label={t("changes.group.again")}
      loading={working}
      onPress={groupAgain}
    />
  );
  return (
    <>
      {related.current ? (
        <View layout="row" gap="regular">
          <View fill>
            <Words size="small" tone="quiet" live>
              {words}
            </Words>
          </View>
          {again}
        </View>
      ) : (
        <Note action={again}>
          <Words size="small">{words}</Words>
        </Note>
      )}
      {failed ? <Failed error={error} /> : null}
    </>
  );
}
