import type { ChangedFile } from "@porcelain/contracts";
import { LineCounts } from "@/features/proof/banner.tsx";
import { useLanguage } from "@/language.tsx";

export function WorkingFiles({ files }: { files: readonly ChangedFile[] }) {
  const { t } = useLanguage();
  return (
    <ul
      aria-label={t("git.files")}
      className="max-h-56 overflow-y-auto overscroll-contain rounded-lg border bg-sunk px-3 py-1.5"
    >
      {files.map((file) => (
        <li key={file.path} className="flex items-center gap-3 py-1">
          <span className="flex-1 truncate font-mono text-xs" title={file.path}>
            {file.path}
          </span>
          <LineCounts {...file} />
        </li>
      ))}
    </ul>
  );
}
