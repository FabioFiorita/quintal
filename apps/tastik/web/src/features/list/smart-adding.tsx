import { useSmartAddItems } from "@tastik/client";
import { limits, smartAddSchema, type Item } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { IconButton } from "@quintal/ui/web";
import { useLanguage } from "../../language.tsx";
import { SparklesIcon } from "../../ui/icons.ts";
import { useAiConsent, useAiFeatures } from "../ai/consent.tsx";
import { aiFailure } from "../saving.ts";

export function useSmartAdding(
  listId: string,
  tagId: string | undefined,
  onAdded: (items: readonly Item[]) => void,
) {
  const { t, locale } = useLanguage();
  const offered = useAiFeatures();
  const consent = useAiConsent();
  const { mutate, reset, isPending, error, data } = useSmartAddItems();
  const [chosen, setChosen] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  const number = numbers(locale);

  function send(note: string, onSent: () => void) {
    const parsed = smartAddSchema.safeParse({ note, tagId });
    setTooLong(!parsed.success && parsed.error.issues.some((issue) => issue.code === "too_big"));
    if (!parsed.success) return false;
    void consent.afterConsent((permission) =>
      mutate(
        { listId, permission, ...parsed.data },
        {
          onSuccess: ({ items }) => {
            onSent();
            onAdded(items);
          },
        },
      ),
    );
    return true;
  }

  return {
    offered,
    on: offered && chosen,
    toggle: () => {
      setChosen(!chosen);
      reset();
    },
    send,
    isPending,
    forget: reset,
    forgetProblem: () => {
      setTooLong(false);
      if (error) reset();
    },
    problem: tooLong
      ? t("smartAdd.tooLong", { number: number(limits.smartAddNoteLength) })
      : error
        ? aiFailure(t, locale, error)
        : undefined,
    notice: data?.fallback
      ? t("smartAdd.asOneItem")
      : data?.cut
        ? t("smartAdd.cut", { number: number(limits.smartAddItems) })
        : undefined,
    question: consent.dialog,
  };
}

export function SmartAddButton({
  smartAdd,
  disabled,
  onToggled,
}: {
  smartAdd: ReturnType<typeof useSmartAdding>;
  disabled: boolean;
  onToggled: () => void;
}) {
  const { t } = useLanguage();
  if (!smartAdd.offered) return null;
  return (
    <IconButton
      aria-pressed={smartAdd.on}
      className={
        smartAdd.on
          ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/40 dark:text-primary-foreground dark:hover:bg-primary/50 dark:hover:text-primary-foreground"
          : "text-muted-foreground hover:text-foreground"
      }
      disabled={disabled}
      label={t("smartAdd.action")}
      tooltip={t("smartAdd.hint")}
      onClick={() => {
        smartAdd.toggle();
        onToggled();
      }}
    >
      <SparklesIcon aria-hidden="true" />
    </IconButton>
  );
}
