import { sampleShowing, useProjectSetup, useSamples } from "@porcelain/client";
import type { SamplesOfProject } from "@porcelain/contracts";
import { Loaded } from "@/features/loaded.tsx";
import { SetupCard } from "@/features/project-setup.tsx";
import { useWide } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { Quiet } from "@/ui/notice.tsx";
import { Split } from "@/ui/split.tsx";
import { Chooser } from "./chooser.tsx";
import { useSamplesPlace } from "./place.ts";
import { SampledFile } from "./sampled-file.tsx";

export function Samples({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  const samples = useSamples(projectId);
  if (useProjectSetup(t, projectId)?.isAsked) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-5">
        <SetupCard projectId={projectId} />
      </main>
    );
  }
  return <Loaded query={samples}>{(found) => <Workspace found={found} />}</Loaded>;
}

function Workspace({ found }: { found: SamplesOfProject }) {
  const { t } = useLanguage();
  const { area, part, path } = useSamplesPlace();
  const wide = useWide();
  const look = found.looks.find((one) => one.area === area);
  const sample = look && (wide || path) ? sampleShowing(look, part) : undefined;
  const open = sample && { part: sample.part, path: path ?? sample.path };
  const file =
    look && sample && open ? (
      <SampledFile
        key={`${look.lookedAt} ${open.part} ${open.path}`}
        look={look}
        sample={sample}
        path={open.path}
      />
    ) : undefined;
  const chooser = (
    <main className="h-full">
      <Chooser found={found} look={look} open={open} />
    </main>
  );
  if (!wide) return file ? <main className="h-full">{file}</main> : chooser;
  if (!look) return chooser;
  return (
    <Split
      label={t("samples.resize")}
      left={chooser}
      right={
        <aside aria-label={t("proof.title")} className="h-full overflow-hidden">
          {file ?? <Quiet title={t("samples.pick")} />}
        </aside>
      }
    />
  );
}
