import { addDays } from "@capshug/contracts";
import { Pressable, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, DateField, Icon, useLanguage } from "../../ui/index.ts";

export function DayBar({
  date,
  today,
  onChange,
}: {
  date: string;
  today: string;
  onChange: (date: string) => void;
}) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const past = date < today;
  const stepTo = (next: string) => {
    haptics.tap("tick");
    onChange(next);
  };
  return (
    <View className="flex-row items-center gap-2">
      <DayStep label={t("history.previousDay")} earlier onPress={() => stepTo(addDays(date, -1))} />
      <View className="flex-1">
        <DateField label={t("history.day")} hideLabel value={date} onChange={onChange} />
      </View>
      <View
        aria-hidden={!past}
        pointerEvents={past ? "auto" : "none"}
        className={`flex-row items-center gap-2 ${past ? "" : "opacity-0"}`}
      >
        <DayStep
          label={t("history.nextDay")}
          earlier={false}
          onPress={() => stepTo(addDays(date, 1))}
        />
        <Button kind="secondary" label={t("history.today")} onPress={() => stepTo(today)} />
      </View>
    </View>
  );
}

function DayStep({
  label,
  earlier,
  onPress,
}: {
  label: string;
  earlier: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      className="size-10 items-center justify-center rounded-4xl active:bg-muted"
    >
      <View className={earlier ? "rotate-180" : ""}>
        <Icon name="next" size={22} />
      </View>
    </Pressable>
  );
}
