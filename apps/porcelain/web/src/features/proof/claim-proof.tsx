import { useChanges } from "@porcelain/client";
import type { Citation, Claim } from "@porcelain/contracts";
import { lineRange, nameOf } from "@/features/claims/status-words.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Chip } from "@/ui/chip.tsx";
import type { CitedLines } from "@/ui/code/citation.tsx";
import { useKept } from "@/ui/hooks/use-kept.ts";
import { Quiet } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";
import { PathLine } from "./banner.tsx";
import { FileDiff } from "./file-diff.tsx";
import { FileText } from "./file-text.tsx";

const tones: Record<Claim["status"], CitedLines["tone"]> = {
  proven: "celadon",
  doubt: "amber",
  stale: "amber",
  unchecked: "ink",
};

export function ClaimProof({ claim }: { claim: Claim }) {
  const { t } = useLanguage();
  const { place, show } = usePlace();
  const { citations } = claim;
  const at = Math.min(place.cite ?? 1, citations.length);
  const citation = citations[at - 1];
  if (!citation) {
    return (
      <Quiet title={t("proof.noCitations.title")}>
        <p className="text-muted-foreground">{t("proof.noCitations.body")}</p>
      </Quiet>
    );
  }
  return (
    <div className="flex h-full flex-col">
      {citations.length > 1 ? (
        <ul
          aria-label={t("claim.citations")}
          className="flex h-11 shrink-0 items-center gap-1.5 overflow-x-auto border-b px-4 [scrollbar-width:none]"
        >
          {citations.map((cited, index) => (
            <li key={index}>
              <Chip
                selected={index + 1 === at}
                title={cited.path}
                onClick={() => show({ ...place, claim: claim.id, cite: index + 1 })}
                className="font-mono"
              >
                {nameOf(cited.path)}:{lineRange(cited)}
              </Chip>
            </li>
          ))}
        </ul>
      ) : null}
      <CitedCode citation={citation} tone={tones[claim.status]} />
    </div>
  );
}

const looks = ["diff", "file"] as const;

function CitedCode({ citation, tone }: { citation: Citation; tone: CitedLines["tone"] }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const { data: changes } = useChanges(topicId, "topic");
  const [look, setLook] = useKept("porcelain.citation", looks);
  const changed = changes?.files.some(({ path }) => path === citation.path);
  const cited = { ...citation, tone };
  const { path } = citation;
  return (
    <>
      <PathLine path={path}>
        {changed ? (
          <Segments
            label={t("proof.look")}
            value={look}
            onChange={setLook}
            options={[
              { value: "diff", label: t("proof.look.diff") },
              { value: "file", label: t("proof.look.file") },
            ]}
          />
        ) : null}
      </PathLine>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {changes === undefined ? null : changed && look === "diff" ? (
          <FileDiff scope="topic" path={path} cited={cited} />
        ) : (
          <FileText path={path} cited={cited} />
        )}
      </div>
    </>
  );
}
