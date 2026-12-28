import { useLanguage } from "@/language.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { RepositoryPicker } from "./repository-picker.tsx";

export function AddProject({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent closeLabel={t("app.close")}>
        <DialogHeader>
          <DialogTitle>{t("project.add")}</DialogTitle>
        </DialogHeader>
        <RepositoryPicker onAdded={onClose} />
      </DialogContent>
    </Dialog>
  );
}
