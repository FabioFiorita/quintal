import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Sheet, TextField, View, Words } from "../../ui/index.ts";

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
      <View gap="regular">
        <Words size="small" tone="quiet">
          {claim}
        </Words>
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
