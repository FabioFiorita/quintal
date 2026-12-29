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
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Bar, Button, copyToPhone, Even, Icon, Text } from "../../ui/index.ts";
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
      {error ? (
        <Failure error={error} />
      ) : unanswered ? (
        <Text variant="error">{t("claims.noChecker")}</Text>
      ) : null}
      {waiting || toCheck.length > 0 ? (
        <>
          <Text variant="label">{waiting ?? counts.notChecked(toCheck.length)}</Text>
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
    <View className="flex-row items-center gap-2">
      <Icon
        name={arrived ? "check" : "alert"}
        color={arrived ? "accent-celadon-ink" : "accent-amber-ink"}
      />
      <View className="flex-1">
        <Text live>{words}</Text>
        <Text variant="quiet">{dates.moment(createdAt)}</Text>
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
