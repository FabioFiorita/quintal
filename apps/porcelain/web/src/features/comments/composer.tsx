import { useWriting } from "@porcelain/client";
import type { WrittenComment } from "@porcelain/client";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@quintal/ui/shadcn/input-group";
import { useMediaQuery } from "@quintal/ui/web";
import type { ReactNode } from "react";
import { Failure } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { focus } from "@/ui/focus.ts";
import { SendIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { reveal } from "@/ui/reveal.ts";
import { useDraft } from "./drafts.ts";

export function Composer({
  about,
  draft,
  start,
  onClose,
  children,
}: {
  about: Omit<WrittenComment, "body">;
  draft: string;
  start?: string | undefined;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const touch = useMediaQuery("(pointer: coarse)");
  const [text, setText] = useDraft(draft, start);
  const { saving, error, send } = useWriting(usePlace().topicId);
  const body = text.trim();
  const ready = body !== "" && !saving;
  const submit = () =>
    send({ ...about, body }, () => {
      setText("");
      onClose();
    });
  return (
    <div ref={reveal} className="flex w-full max-w-2xl scroll-my-3 flex-col gap-2">
      {error ? (
        <Notice>
          <Failure error={error} />
        </Notice>
      ) : null}
      <InputGroup className="bg-raised">
        <InputGroupTextarea
          ref={touch ? undefined : focus}
          aria-label={t("comment.write")}
          placeholder={t("comment.write")}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose();
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && ready) submit();
          }}
          className="min-h-16 text-base"
        />
        <InputGroupAddon align="block-end" className="flex-wrap">
          <span className="flex-1 basis-40 text-xs font-normal text-pretty">{children}</span>
          <span className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("comment.cancel")}
            </Button>
            <Button
              variant="default"
              disabled={!ready && !saving}
              loading={saving}
              onClick={submit}
            >
              <SendIcon aria-hidden="true" />
              {t("comment.send")}
            </Button>
          </span>
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
}
