import type { RevealProps } from "@quintal/onboarding/mobile";
import {
  starterList,
  starterListWords,
  useStarterListEditing,
  useStartingStarterList,
  useTastikClient,
  type TastikOnboarding,
} from "@tastik/client";
import type { CreateStarterList } from "@tastik/contracts";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, IconButton, ListMark, Text, TextField, useLanguage } from "../../ui/index.ts";

export function StarterListEditor({ answers }: RevealProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const client = useTastikClient();
  const { starterList: device } = useIntegrations();
  const start = useStartingStarterList(device, answers, starterListWords(t), () => client.newId());
  if (start.data === undefined) return null;
  return <Editing key={start.data.id} start={start.data} answers={answers} />;
}

function Editing({ start, answers }: { start: CreateStarterList } & RevealProps<TastikOnboarding>) {
  const { t } = useLanguage();
  const { starterList: device } = useIntegrations();
  const { draft, rename, renameItem, removeItem, addItem } = useStarterListEditing(start, device);
  const list = starterList(answers);
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <ListMark icon={list.icon} color={list.color} />
        <View className="flex-1">
          <TextField
            label={t("onboarding.starterList.listName")}
            hideLabel
            value={draft.name}
            onChange={rename}
          />
        </View>
      </View>
      {draft.items.map((item, index) => (
        <TextField
          key={item.key}
          label={t("onboarding.starterList.itemName", { position: index + 1 })}
          hideLabel
          value={item.name}
          onChange={(name) => renameItem(item.key, name)}
          autoFocus={item.key.startsWith("added-") && item.name === ""}
          trailing={
            <IconButton
              icon="close"
              label={
                item.name.trim() === ""
                  ? t("onboarding.starterList.removeEmpty", { position: index + 1 })
                  : t("onboarding.starterList.remove", { name: item.name.trim() })
              }
              onPress={() => removeItem(item.key)}
            />
          }
        />
      ))}
      <Button kind="secondary" label={t("onboarding.starterList.add")} onPress={addItem} />
      <Text variant="quiet">{starterListWords(t).sharing[list.sharedWith]}</Text>
    </View>
  );
}
