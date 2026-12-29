import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@quintal/ui/shadcn/input-group";
import { useMediaQuery } from "@quintal/ui/web";
import type { ReactNode } from "react";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { focus } from "@/ui/focus.ts";
import { Notice } from "@/ui/notice.tsx";
import { reveal } from "@/ui/reveal.ts";
import { useDraft } from "./drafts.ts";

export function CommentBox({
  asks,
  draft,
  start,
  submit,
  saving,
  error,
  onSubmit,
  onClose,
  children,
}: {
  asks: string;
  draft: string;
  start?: string | undefined;
  submit: ReactNode;
  saving: boolean;
  error?: unknown;
  onSubmit: (body: string, onDone: () => void) => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const touch = useMediaQuery("(pointer: coarse)");
  const [text, setText] = useDraft(draft, start);
  const body = text.trim();
  const ready = body !== "" && !saving;
  const save = () =>
    onSubmit(body, () => {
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
          aria-label={asks}
          placeholder={asks}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose();
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && ready) save();
          }}
          className="min-h-16 text-base"
        />
        <InputGroupAddon align="block-end" className="flex-wrap">
          <div className="flex-1 basis-40 text-xs font-normal text-pretty">{children}</div>
          <span className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("comment.cancel")}
            </Button>
            <Button variant="default" disabled={!ready && !saving} loading={saving} onClick={save}>
              {submit}
            </Button>
          </span>
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
}
