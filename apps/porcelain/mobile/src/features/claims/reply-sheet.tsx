import type { Verdict } from "@porcelain/client";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Button, Sheet, TextField, View, Words } from "../../ui/index.ts";

export type Reply = Exclude<Verdict["choice"], "approve">;

export function ReplySheet({
  choice,
  claim,
  onClose,
  onSave,
}: {
  choice: Reply | undefined;
  claim: string;
  onClose: () => void;
  onSave: (choice: Reply, note: string) => void;
}) {
  const { t } = useLanguage();
  const [note, setNote] = useState("");
  const [shown, setShown] = useState<Reply>("reject");
  if (choice && choice !== shown) setShown(choice);
  const written = note.trim();
  return (
    <Sheet
      open={choice !== undefined}
      title={t(shown === "reject" ? "claim.reject" : "claim.comment")}
      onClose={onClose}
    >
      <View gap="regular">
        <Words size="small" tone="quiet">
          {claim}
        </Words>
        <TextField label={t(`reply.${shown}`)} lines="paragraph" value={note} onChange={setNote} />
        <Button
          label={t(`reply.${shown}.save`)}
          disabled={shown === "comment" && written === ""}
          onPress={() => {
            onSave(shown, written);
            setNote("");
          }}
        />
      </View>
    </Sheet>
  );
}
