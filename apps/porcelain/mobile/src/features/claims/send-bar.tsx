import { type Sent, useSending } from "@porcelain/client";
import type { Claim, Topic } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Bar, Button, copyToPhone, Glyph, Note, View, Words } from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { Failure } from "../loaded.tsx";

export function SendBar({ topic, claims }: { topic: Topic; claims: readonly Claim[] }) {
  const state = useSending(topic, claims, useLanguage());
  if (!state) return null;
  const { delivery, error, outdated, waiting } = state;
  return (
    <Bar>
      {delivery ? <LastDelivery key={delivery.id} delivery={delivery} /> : null}
      {error ? (
        <Note>
          <Failure error={error} />
        </Note>
      ) : null}
      {outdated ? (
        <Words size="small" tone="amber">
          {outdated}
        </Words>
      ) : null}
      {waiting ? (
        <View layout="row" gap="regular">
          <View fill>
            <Words size="small" face="strong">
              {waiting}
            </Words>
          </View>
          <Button
            size="compact"
            label={state.sendWords}
            loading={state.sending}
            onPress={state.send}
          />
        </View>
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
