import type { ProjectSamples, Sample, SamplesOfProject } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { useMutationState } from "@tanstack/react-query";
import { looking, useLookAt } from "./changes.ts";

export function useLooking(
  projectId: string,
  area: string | undefined,
  { looks, reading }: SamplesOfProject,
) {
  const { mutate } = useLookAt(projectId);
  const last = useMutationState({
    filters: { mutationKey: looking(projectId) },
    select: ({ state }) => state,
  })
    .filter(({ variables }) => variables === area)
    .at(-1);
  const look = looks.find((one) => one.area === area);
  const working = last?.status === "pending" || reading.some((one) => one === area);
  const answered = look && last && Date.parse(look.lookedAt) > last.submittedAt;
  const { problem } = (last?.data ?? {}) as { problem?: unknown };
  return {
    look: (wanted: string) => mutate(wanted),
    working,
    failed: !working && !answered && Boolean(last?.error ?? problem),
    error: last?.error ?? null,
  };
}

export const sampleShowing = ({ samples }: ProjectSamples, part: string | undefined) =>
  part === undefined ? samples[0] : samples.find((sample) => sample.part === part);

export const filesLike = ({ path, alike }: Sample, open: string) =>
  [path, ...alike.map((other) => other.path)].filter((one) => one !== open);

export interface SampleComment {
  readonly id: string;
  readonly area: string;
  readonly part: string;
  readonly headSha: string;
  readonly path: string;
  readonly startLine: number;
  readonly endLine: number;
  readonly body: string;
  readonly alike: readonly string[];
}

export const linesAt = ({
  path,
  startLine,
  endLine,
}: Pick<SampleComment, "path" | "startLine" | "endLine">) =>
  startLine === endLine ? `${path}:${startLine}` : `${path}:${startLine}-${endLine}`;

export function requestFor(
  t: Translate,
  project: string,
  comments: readonly SampleComment[],
): string {
  const asked = comments.map((comment, index) =>
    [
      `${index + 1}. ${linesAt(comment)} (${comment.headSha.slice(0, 9)})`,
      comment.body,
      ...(comment.alike.length > 0
        ? [t("samples.request.all"), ...comment.alike.map((path) => `- ${path}`)]
        : [t("samples.request.one")]),
    ].join("\n"),
  );
  return [t("samples.request", { project }), ...asked].join("\n\n");
}
