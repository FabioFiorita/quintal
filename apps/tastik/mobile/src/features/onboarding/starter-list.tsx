import type { RevealProps } from "@quintal/onboarding/mobile";
import { useStarterListEditor, type TastikOnboarding } from "@tastik/client";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, IconButton, ListMark, Text, TextField, useLanguage } from "../../ui/index.ts";

export function StarterListEditor({ answers }: RevealProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const { starterList: device } = useIntegrations();
  const list = useStarterListEditor(device, answers, t);
  if (list === undefined) return null;
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <ListMark icon={list.icon} color={list.color} />
        <View className="flex-1">
          <TextField
            label={t("onboarding.starterList.listName")}
            hideLabel
            value={list.name}
            onChange={list.rename}
          />
        </View>
      </View>
      {list.items.map((item) => (
        <TextField
          key={item.key}
          label={item.label}
          hideLabel
          value={item.name}
          onChange={item.rename}
          autoFocus={item.justAdded}
          trailing={<IconButton icon="close" label={item.removeLabel} onPress={item.remove} />}
        />
      ))}
      <Button kind="secondary" label={t("onboarding.starterList.add")} onPress={list.addItem} />
      <Text variant="quiet">{list.sharing}</Text>
    </View>
  );
}
