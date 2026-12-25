import {
  createToaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@quintal/ui/shadcn/toast";
import type { AiPermission } from "@quintal/ai/client";
import { organizeRun, useUndoOrganized, type Organized } from "@tastik/client";
import { limits, type ListDetail } from "@tastik/contracts";
import { numbers, organizeCounts } from "@tastik/i18n";
import { createContext, use, useState, type ReactNode } from "react";
import { useLanguage } from "../../language.tsx";
import { Confirm } from "../../ui/confirm.tsx";
import { useAiConsent, useAiFeatures } from "../ai/consent.tsx";
import { saveFailure } from "../saving.ts";
import { OrganizeDialog } from "./dialog.tsx";

type OrganizeRun = ReturnType<typeof organizeRun>;

interface Chosen {
  readonly itemId?: string | undefined;
  readonly permission?: AiPermission | undefined;
  readonly run: number;
  readonly open: boolean;
}

interface Organize {
  readonly open?: (itemId?: string) => void;
  readonly dismiss: () => void;
}

const OrganizeContext = createContext<Organize>({ dismiss: () => undefined });

export function useOrganize() {
  return use(OrganizeContext);
}

export function OrganizeProvider({ list, children }: { list: ListDetail; children: ReactNode }) {
  const { t, locale } = useLanguage();
  const number = numbers(locale);
  const aiFeatures = useAiFeatures();
  const consent = useAiConsent();
  const undo = useOrganizedUndo(list.id);
  const [chosen, setChosen] = useState<Chosen>({ run: 0, open: false });
  const [asking, setAsking] = useState<{ open: boolean; run?: OrganizeRun }>({ open: false });
  const { run } = asking;

  function show(itemId?: string, permission?: AiPermission) {
    setChosen(({ run }) => ({ itemId, permission, run: run + 1, open: true }));
  }

  function open(itemId?: string) {
    const run = organizeRun(list, itemId);
    const { requests } = run;
    if (requests === 0) show(itemId);
    else if (requests === 1) void consent.afterConsent((permission) => show(itemId, permission));
    else setAsking({ open: true, run });
  }

  return (
    <OrganizeContext value={{ open: aiFeatures ? open : undefined, dismiss: undo.dismiss }}>
      {children}
      <Confirm
        open={asking.open}
        onOpenChange={(open) => setAsking((asked) => ({ ...asked, open }))}
        title={t(run?.onlyFirst ? "organize.confirmFirst" : "organize.confirmTitle", {
          number: number(run?.items.length ?? 0),
        })}
        description={t("organize.confirmDetail", {
          requests: number(run?.requests ?? 0),
          limit: number(limits.aiRequestsPerMonth),
        })}
        confirm={t("capture.organize")}
        cancel={t("list.cancel")}
        destructive={false}
        onConfirm={() => {
          void consent.afterConsent((permission) => show(undefined, permission));
          return Promise.resolve();
        }}
      />
      {consent.dialog}
      <OrganizeDialog
        key={chosen.run}
        list={list}
        itemId={chosen.itemId}
        permission={chosen.permission}
        open={chosen.open}
        onClose={() => setChosen((shown) => ({ ...shown, open: false }))}
        onOrganized={undo.show}
      />
      {undo.toast}
    </OrganizeContext>
  );
}

function useOrganizedUndo(listId: string) {
  const { t, locale } = useLanguage();
  const counted = organizeCounts(t, locale);
  const { undo } = useUndoOrganized(listId);
  const [toaster] = useState(() => createToaster({ duration: Infinity }));

  function show({ saved, left }: Omit<Organized, "at">) {
    const someoneChanged = left === 0 ? undefined : counted("left", left);
    toaster({
      id: "organized",
      title: saved.length === 0 ? someoneChanged : counted("organized", saved.length),
      description: saved.length === 0 ? undefined : someoneChanged,
      action:
        saved.length === 0
          ? undefined
          : {
              label: t("list.undo"),
              onAction: () =>
                undo(saved).then(
                  (kept) => {
                    if (kept > 0) toaster({ id: "kept", title: counted("notUndone", kept) });
                  },
                  (error: unknown) => {
                    toaster({ id: "organized", description: t(saveFailure(error)) });
                    throw error;
                  },
                ),
            },
    });
  }

  const toast = (
    <ToastRegion
      className="[:root:has([aria-modal=true])_&]:hidden"
      toaster={toaster}
      aria-label={t("organize.result")}
    >
      {() => (
        <Toast>
          <ToastContent>
            <div className="grid min-w-0 flex-1 gap-1">
              <ToastTitle />
              <ToastDescription />
            </div>
            <ToastAction />
            <ToastClose aria-label={t("app.close")} />
          </ToastContent>
        </Toast>
      )}
    </ToastRegion>
  );
  return { show, toast, dismiss: () => toaster.dismiss() };
}
