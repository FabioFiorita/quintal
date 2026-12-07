import { useUpdateRequired, type AppVersionGate } from "@quintal/api/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@quintal/ui/shadcn/alert-dialog";
import { macDownloads } from "@tastik/i18n/site";
import { useLanguage } from "../../language.tsx";

export interface UpdateRequiredServices {
  gate: AppVersionGate;
  openInBrowser: (url: string) => void;
}

export function UpdateRequiredScreen({ gate, openInBrowser }: UpdateRequiredServices) {
  const { t } = useLanguage();
  return (
    <AlertDialog open={useUpdateRequired(gate)}>
      <AlertDialogContent className="inset-0 top-0 left-0 h-dvh translate-x-0 translate-y-0 place-content-center justify-items-center rounded-none bg-background ring-0 data-[size=default]:max-w-none data-[size=default]:sm:max-w-none">
        <div className="grid max-w-sm gap-6 text-center">
          <div className="grid gap-2">
            <AlertDialogTitle className="text-2xl">{t("update.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("update.detail")}</AlertDialogDescription>
          </div>
          <AlertDialogAction size="lg" onClick={() => openInBrowser(macDownloads)}>
            {t("update.download")}
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
