import type { LookingAt } from "@porcelain/contracts";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@quintal/ui/shadcn/input-group";
import { useMediaQuery } from "@quintal/ui/web";
import { useDraft } from "@/features/comments/drafts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { focus } from "@/ui/focus.ts";
import { SendIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { useLookingWords } from "./looking-at.ts";

const longest = 2000;

export function AskComposer({
  draft,
  lookingAt,
  isWorking,
  isSending,
  error,
  onAsk,
}: {
  draft: string;
  lookingAt: LookingAt;
  isWorking: boolean;
  isSending: boolean;
  error: unknown;
  onAsk: (question: string, onAsked: () => void) => void;
}) {
  const { t } = useLanguage();
  const touch = useMediaQuery("(pointer: coarse)");
  const [text, setText] = useDraft(draft);
  const looking = useLookingWords(lookingAt);
  const question = text.trim();
  const ready = question.length > 1 && !isWorking && !isSending;
  const submit = () => onAsk(question, () => setText(""));
  return (
    <div className="shrink-0 border-t bg-sunk px-3 py-3 wide:px-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-2">
        {error ? (
          <Notice>
            <Failure error={error} />
          </Notice>
        ) : null}
        <InputGroup className="bg-raised">
          <InputGroupTextarea
            ref={touch ? undefined : focus}
            aria-label={t("ask.write")}
            placeholder={t("ask.write")}
            maxLength={longest}
            value={text}
            onChange={(event) => setText(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              if (touch && !event.metaKey && !event.ctrlKey) return;
              event.preventDefault();
              if (ready) submit();
            }}
            className="max-h-40 min-h-12 text-base"
          />
          <InputGroupAddon align="block-end">
            <span className="min-w-0 flex-1 truncate text-xs font-normal">
              {looking ? t("ask.lookingAt", { what: looking }) : null}
            </span>
            <Button
              variant="default"
              disabled={!ready && !isSending}
              loading={isSending}
              onClick={submit}
            >
              <SendIcon aria-hidden="true" />
              {t("ask.send")}
            </Button>
          </InputGroupAddon>
        </InputGroup>
      </div>
    </div>
  );
}
