import {
  folderOf,
  nameOf,
  type ChangedFile,
  type ChangeSamples,
  type Looked,
  type ProjectSamples,
  type Sample,
  type SampleComment,
  type SamplesOfProject,
  type TopicDetail,
} from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { type MutationState, useMutationState } from "@tanstack/react-query";
import { useState } from "react";
import {
  looking,
  lookingAtChange,
  useLookAt,
  useLookAtChange,
  useChangeSamples,
} from "./reading.ts";
import { silentWords } from "../../words.ts";
import { useTokens } from "../code/use-tokens.ts";

function lookingNow(
  look: ChangeSamples | null | undefined,
  last: MutationState<Looked, unknown, unknown> | undefined,
  reading: boolean,
) {
  const working = last?.status === "pending" || reading;
  const answered = look && last && Date.parse(look.lookedAt) > last.submittedAt;
  return {
    working,
    failed: !working && !answered && Boolean(last?.error ?? last?.data?.problem),
    error: last?.error ?? null,
    silentFolder: last?.data?.silentFolder,
  };
}

export const noSamplesWords = (t: Translate, { silentFolder }: Pick<Looked, "silentFolder">) =>
  silentWords(t, silentFolder) ?? t("samples.failed");

const useRuns = (mutationKey: readonly string[]) =>
  useMutationState({
    filters: { mutationKey },
    select: ({ state }) => state as MutationState<Looked, unknown, unknown>,
  });

export function useLooking(
  projectId: string,
  area: string | undefined,
  { looks, reading }: SamplesOfProject,
  openArea: (area: string) => void,
) {
  const { mutate } = useLookAt(projectId);
  const last = useRuns(looking(projectId)).findLast(({ variables }) => variables === area);
  const look = looks.find((one) => one.area === area);
  return {
    look: (wanted: string) => mutate(wanted),
    choose: (wanted: string) => {
      openArea(wanted);
      if (!looks.some((one) => one.area === wanted)) mutate(wanted);
    },
    earlier: looks.filter((one) => one !== look),
    ...lookingNow(
      look,
      last,
      reading.some((one) => one === area),
    ),
  };
}

const enoughToSample = 6;

export function useSamplesInReview(
  { topic: { id: topicId, headSha }, project }: Pick<TopicDetail, "topic" | "project">,
  files: readonly ChangedFile[],
) {
  const { mutate } = useLookAtChange(topicId);
  const last = useRuns(lookingAtChange(topicId)).at(-1);
  const { data } = useChangeSamples(topicId);
  if (!data) return undefined;
  const { look, reading } = data;
  const toRead = files.filter(
    ({ supporting, status, binary }) => !supporting && status !== "deleted" && !binary,
  );
  if (!look && (!project.checker || toRead.length < enoughToSample)) return undefined;
  const isCurrent = look?.headSha === headSha;
  return {
    found: look,
    isCurrent,
    parts: look?.samples.map(({ part }) => part).join(", "),
    placeOf: ({ path, startLine, endLine }: Sample, wanted: string) => ({
      path: wanted,
      ...(wanted === path && isCurrent ? { from: startLine, to: endLine } : {}),
    }),
    look: () => mutate(),
    ...lookingNow(look, last, reading),
  };
}

export function useFilesLike(topicId: string, path: string) {
  const sample = useChangeSamples(topicId).data?.look?.samples.find(
    (one) => one.path === path || one.alike.some((other) => other.path === path),
  );
  return sample ? filesLike(sample, path) : [];
}

export function foldersBySize({ folders, sizes }: SamplesOfProject) {
  const largest = Math.max(1, ...Object.values(sizes));
  return folders.map((path) => {
    const named = path.replace(/\/src$/, "");
    return {
      path,
      name: nameOf(named),
      inside: named.includes("/") ? folderOf(named) : undefined,
      files: sizes[path],
      largest,
    };
  });
}

export const sampleShowing = ({ samples }: ProjectSamples, part: string | undefined) =>
  part === undefined ? samples[0] : samples.find((sample) => sample.part === part);

export type SizedFolder = ReturnType<typeof foldersBySize>[number];

export interface ShownAreas<Area> {
  readonly areas: readonly Area[];
  readonly onChoose: (area: string) => void;
}

export interface ShownSample {
  readonly sample: Sample;
  readonly open: string | undefined;
  readonly onOpen: (path: string) => void;
}

export function useSampleCard({ sample, open }: Omit<ShownSample, "onOpen">) {
  const { alike, path, opening } = sample;
  const tokens = useTokens(path, opening);
  const [unfolded, unfold] = useState(() => alike.some((other) => other.path === open));
  const others = [...alike].sort((a, b) => Number(b.differs !== null) - Number(a.differs !== null));
  const differ = others.filter(({ differs }) => differs !== null).length;
  return { ...sample, tokens, others, differ, unfolded, unfold };
}

export const filesLike = ({ path, alike }: Sample, open: string) =>
  [path, ...alike.map((other) => other.path)].filter((one) => one !== open);

export const linesAt = ({
  path,
  startLine,
  endLine,
}: Pick<SampleComment, "path" | "startLine" | "endLine">) =>
  startLine === endLine ? `${path}:${startLine}` : `${path}:${startLine}-${endLine}`;

const forAll = (t: Translate, alike: readonly string[]) =>
  [t("samples.request.all"), ...alike.map((path) => `- ${path}`)].join("\n");

export const forEvery = (t: Translate, body: string, alike: readonly string[]) =>
  alike.length > 0 ? `${body}\n\n${forAll(t, alike)}` : body;

export function requestFor(
  t: Translate,
  project: string,
  comments: readonly SampleComment[],
): string {
  const asked = comments.map((comment, index) =>
    [
      `${index + 1}. ${linesAt(comment)} (${comment.headSha.slice(0, 9)})`,
      comment.body,
      comment.alike.length > 0 ? forAll(t, comment.alike) : t("samples.request.one"),
    ].join("\n"),
  );
  return [t("samples.request", { project }), ...asked].join("\n\n");
}
