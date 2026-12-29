import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Button, Sheet, Text, TextField } from "../../ui/index.ts";

export function RejectSheet({
  open,
  claim,
  onClose,
  onSave,
}: {
  open: boolean;
  claim: string;
  onClose: () => void;
  onSave: (note: string) => void;
}) {
  const { t } = useLanguage();
  const [note, setNote] = useState("");
  return (
    <Sheet open={open} title={t("claim.reject")} onClose={onClose}>
      <View className="gap-5 px-2">
        <Text variant="quiet">{claim}</Text>
        <TextField label={t("reply.reject")} lines="paragraph" value={note} onChange={setNote} />
        <Button
          label={t("reply.reject.save")}
          onPress={() => {
            onSave(note.trim());
            setNote("");
          }}
        />
      </View>
    </Sheet>
  );
}
