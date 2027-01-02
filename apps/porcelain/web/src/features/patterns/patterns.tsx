import { areaName, isNotThere, usePatterns, useProjectSetup } from "@porcelain/client";
import { Loaded } from "@/features/loaded.tsx";
import { SetupCard } from "@/features/project-setup.tsx";
import { useLanguage } from "@/language.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { Area } from "./area.tsx";
import { usePatternsPlace } from "./place.ts";
import { Start } from "./start.tsx";

export function Patterns() {
  const language = useLanguage();
  const { projectId, area } = usePatternsPlace();
  const query = usePatterns(projectId);
  if (useProjectSetup(language, projectId)?.isAsked) {
    return (
      <main className="mx-auto h-full max-w-2xl overflow-y-auto px-4 py-5">
        <SetupCard projectId={projectId} />
      </main>
    );
  }
  if (query.data === undefined && isNotThere(query.error)) {
    return <Quiet title={language.t("patterns.update")} />;
  }
  return (
    <main className="h-full">
      <Loaded query={query}>
        {(found) =>
          area ? (
            <Area key={area} area={area} name={areaName(found, area)} found={found} />
          ) : (
            <Start found={found} />
          )
        }
      </Loaded>
    </main>
  );
}
