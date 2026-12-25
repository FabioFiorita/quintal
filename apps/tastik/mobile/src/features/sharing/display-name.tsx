import { View } from "react-native";
import { Sheet, useLanguage } from "../../ui/index.ts";
import { NameForm } from "../account/screens.tsx";

export function NameSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Sheet open={open} title={t("displayName.title")} onClose={onClose}>
      <View className="px-2">
        {open ? <NameForm submit={t("sharing.nameContinue")} onSaved={onSaved} /> : null}
      </View>
    </Sheet>
  );
}
