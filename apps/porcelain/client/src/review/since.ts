import type { ChangeScope } from "@porcelain/contracts";
import { useState } from "react";
import { useFileDiff } from "../queries.ts";
import { type diffLooks, patchedSince } from "./diff.ts";

type Look = (typeof diffLooks)[number];

export function useSince(
  {
    topicId,
    scope,
    path,
    comment,
  }: { topicId: string; scope: ChangeScope; path: string; comment: string | undefined },
  startsWhole: boolean,
) {
  const [chosen, choose] = useState<{ at: string; look: Look }>();
  const { data } = useFileDiff(topicId, scope, path, comment);
  const since = data && patchedSince(path, data);
  if (!since) return undefined;
  const at = `${path} ${comment}`;
  const look = chosen?.at === at ? chosen.look : startsWhole ? "whole" : "since";
  return { ...since, look, onLook: (next: Look) => choose({ at, look: next }) };
}

export type Since = NonNullable<ReturnType<typeof useSince>>;
