import { Textarea } from "@quintal/ui/shadcn/textarea";
import { useState } from "react";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { focus } from "@/ui/focus.ts";
import type { Reply } from "./claim-answer.tsx";

export function ReplyBox({
  choice,
  saving,
  onSave,
  onClose,
}: {
  choice: Reply;
  saving: boolean;
  onSave: (note: string) => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [note, setNote] = useState("");
  const written = note.trim();
  const ready = choice === "reject" || written !== "";
  return (
    <div className="flex flex-col gap-2">
      <Textarea
        ref={focus}
        aria-label={t(`reply.${choice}`)}
        placeholder={t(`reply.${choice}`)}
        value={note}
        onChange={(event) => setNote(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && ready) onSave(written);
        }}
        className="min-h-20 rounded-lg bg-paper text-base"
      />
      <div className="flex gap-2">
        <Button
          variant="default"
          disabled={!ready}
          loading={saving}
          onClick={() => onSave(written)}
        >
          {t(`reply.${choice}.save`)}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          {t("app.close")}
        </Button>
      </div>
    </div>
  );
}
