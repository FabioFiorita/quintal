import { useBlocker } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useLanguage } from "../language.tsx";
import { Confirm } from "@quintal/ui/web";

export function useDiscardChanges() {
  const { t } = useLanguage();
  const unsaved = useRef(false);
  const [discards, setDiscards] = useState(0);
  const [leaving, setLeaving] = useState<{ go: () => void }>();
  const navigation = useBlocker({
    shouldBlockFn: () => unsaved.current,
    enableBeforeUnload: false,
    withResolver: true,
  });

  function leave(go: () => void) {
    unsaved.current = false;
    go();
  }

  return {
    discards,
    leave,
    ask: (go: () => void) => (unsaved.current ? setLeaving({ go }) : go()),
    setUnsaved: (changed: boolean) => {
      unsaved.current = changed;
    },
    question: (
      <Confirm
        open={leaving !== undefined || navigation.status === "blocked"}
        onOpenChange={(open) => {
          if (open) return;
          setLeaving(undefined);
          navigation.reset?.();
        }}
        title={t("discard.title")}
        description={t("discard.detail")}
        confirm={t("discard.confirm")}
        cancel={t("discard.keep")}
        onConfirm={() => {
          setDiscards(discards + 1);
          leave(() => {
            navigation.proceed?.();
            leaving?.go();
          });
          return Promise.resolve();
        }}
      />
    ),
  };
}
