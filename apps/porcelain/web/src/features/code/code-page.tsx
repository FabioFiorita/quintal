import { ProjectHeader } from "@/features/project-header.tsx";
import { Samples } from "@/features/samples/samples.tsx";
import { useLanguage } from "@/language.tsx";
import { Segments } from "@/ui/segments.tsx";
import { Files } from "./files.tsx";
import { useCodePlace } from "./place.ts";

export function CodePage() {
  const { t } = useLanguage();
  const { projectId, tab, openTab } = useCodePlace();
  return (
    <div className="flex h-full flex-col">
      <ProjectHeader projectId={projectId} title={t("code.title")} to="/projects/$projectId/code" />
      <div className="flex shrink-0 border-b px-4 py-2">
        <Segments
          label={t("code.title")}
          value={tab}
          options={[
            { value: "files", label: t("code.files") },
            { value: "samples", label: t("code.samples") },
          ]}
          onChange={openTab}
        />
      </div>
      <div key={projectId} className="min-h-0 flex-1">
        {tab === "files" ? <Files /> : <Samples projectId={projectId} />}
      </div>
    </div>
  );
}
