import type { ChapterFact } from "@capshug/contracts";
import { calendarDay } from "@capshug/i18n/dates";
import { permissionGiven, useAiChoice, type AiPermission } from "@quintal/ai/client";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Icon, Text, useLanguage, useWhenReady } from "../../ui/index.ts";
import { useAccountAiChoice } from "../ai-add/consent.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { factLine } from "./wording.ts";

export function Facts({
  id,
  facts,
  sentences,
  onWrite,
}: {
  id: string | number;
  facts: readonly ChapterFact[];
  sentences: readonly string[] | null;
  onWrite: (permission: AiPermission) => void;
}) {
  const { t, locale } = useLanguage();
  const choice = useAiChoice(useAccountAiChoice());
  const { canWriteSummary } = useTrackingAccess();
  const [open, setOpen] = useState<number | null>(null);
  const permission =
    choice && canWriteSummary && sentences === null ? permissionGiven(choice) : undefined;
  useWhenReady(permission && `${id}:${locale}`, () => permission && onWrite(permission));
  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      {facts.map((fact, index) => (
        <FactLine
          key={fact.kind}
          line={sentences?.[index] ?? factLine(t, locale, fact)}
          days={fact.days}
          first={index === 0}
          open={open === index}
          onPress={() => setOpen(open === index ? null : index)}
        />
      ))}
    </View>
  );
}

function FactLine({
  line,
  days,
  first,
  open,
  onPress,
}: {
  line: string;
  first: boolean;
  days: readonly string[];
  open: boolean;
  onPress: () => void;
}) {
  const { t, locale } = useLanguage();
  return (
    <View className={first ? "" : "border-t border-border"}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={t("rhythm.showDays")}
        onPress={onPress}
        className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-muted"
      >
        <View className="flex-1">
          <Text>{line}</Text>
        </View>
        <Icon name={open ? "minus" : "plus"} size={18} tone="quiet" />
      </Pressable>
      {open ? (
        <View className="flex-row flex-wrap gap-2 px-4 pb-4">
          {days.map((day) => (
            <View key={day} className="rounded-full bg-muted px-3 py-1">
              <Text variant="quiet">{calendarDay(locale, day)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
