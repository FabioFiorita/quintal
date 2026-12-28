import { type needsYou, useBeingChecked, useCheckProblem, useRecheck } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Button, Card, Glyph, Note, StatusMark, View, Words } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Failure } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";

export function NeedsYou({ needs: { claims, toCheck } }: { needs: ReturnType<typeof needsYou> }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { topicId, choose } = usePlace();
  const unanswered = useCheckProblem(topicId);
  const checking = useBeingChecked(topicId);
  const { error, mutate } = useRecheck(topicId);
  if (claims.length + toCheck.length === 0 && !error && !unanswered) return null;
  return (
    <View ground="amber" label={t("needs.title")}>
      <View layout="row" gap="regular" pad="head">
        <View fill>
          <Words size="small" face="strong" tone="amber" heading>
            {t("needs.title")}
          </Words>
        </View>
        {toCheck.length > 0 ? (
          <Button
            kind="secondary"
            size="compact"
            label={counts.check(toCheck.length)}
            loading={toCheck.every((id) => checking.has(id))}
            onPress={() => mutate(toCheck)}
          />
        ) : null}
      </View>
      {error || unanswered ? (
        <Note>
          {error ? <Failure error={error} /> : <Words size="small">{t("claims.noChecker")}</Words>}
        </Note>
      ) : null}
      {claims.map(({ claim: { id, title, status }, reason }) => (
        <Card
          key={id}
          look="plain"
          label={`${title}, ${reason}`}
          onPress={() => choose({ claim: id })}
        >
          <View layout="top" gap="regular">
            <StatusMark mark={status} size={18} />
            <View fill gap="tight">
              <Words size="small" face="strong">
                {title}
              </Words>
              <Words size="small" lines={2}>
                {reason}
              </Words>
            </View>
            <Glyph name="down" tone="amber" />
          </View>
        </Card>
      ))}
    </View>
  );
}
