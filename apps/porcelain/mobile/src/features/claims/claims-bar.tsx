import {
  claimsToRead,
  type Sent,
  useBeingChecked,
  useCheckProblem,
  useRecheck,
  useSending,
} from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Bar, Button, copyToPhone, Even, Glyph, Note, View, Words } from "../../ui/index.ts";
import { useCounts, useDates } from "../counts.ts";
import { Failure } from "../loaded.tsx";

export function ClaimsBar({
  detail: { topic, claims },
  last,
}: {
  detail: TopicDetail;
  last: boolean;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const sending = useSending(topic, claims, useLanguage());
  const unanswered = useCheckProblem(topic.id);
  const checking = useBeingChecked(topic.id);
  const recheck = useRecheck(topic.id);
  const { toCheck } = claimsToRead(claims);
  if (!sending && toCheck.length === 0) return null;
  const error = recheck.error ?? sending?.error;
  const waiting = sending?.waiting;
  return (
    <Bar last={last}>
      {sending?.delivery ? (
        <LastDelivery key={sending.delivery.id} delivery={sending.delivery} />
      ) : null}
      {error || unanswered ? (
        <Note>
          {error ? <Failure error={error} /> : <Words size="small">{t("claims.noChecker")}</Words>}
        </Note>
      ) : null}
      {waiting || toCheck.length > 0 ? (
        <>
          <Words size="small" face="strong">
            {waiting ?? counts.notChecked(toCheck.length)}
          </Words>
          <Even>
            {toCheck.length > 0 ? (
              <Button
                kind="secondary"
                size="compact"
                label={counts.check(toCheck.length)}
                loading={toCheck.every((id) => checking.has(id))}
                onPress={() => recheck.mutate(toCheck)}
              />
            ) : null}
            {sending && waiting ? (
              <Button
                size="compact"
                label={sending.sendWords}
                loading={sending.sending}
                onPress={sending.send}
              />
            ) : null}
          </Even>
        </>
      ) : null}
    </Bar>
  );
}

function LastDelivery({ delivery: { arrived, words, createdAt, copyText } }: { delivery: Sent }) {
  const { t } = useLanguage();
  const dates = useDates();
  const [copied, setCopied] = useState(false);
  return (
    <View layout="row" gap="small">
      <Glyph name={arrived ? "check" : "alert"} tone={arrived ? "celadon" : "amber"} />
      <View fill>
        <Words size="small" live>
          {words}
        </Words>
        <Words size="tiny" tone="quiet">
          {dates.moment(createdAt)}
        </Words>
      </View>
      <Button
        kind="secondary"
        size="compact"
        label={t(copied ? "send.copied" : "send.copy")}
        onPress={() => void copyToPhone(copyText).then(setCopied)}
      />
    </View>
  );
}
