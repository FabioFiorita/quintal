import { inNoLine } from "@quintal/api/client";
import { change, query } from "../../product.ts";
import { keys } from "../../keys.ts";
import { refresh } from "../../refresh.ts";

const always = { staleTime: 0 } as const;

export const [, useSamples] = query(
  keys.samples,
  (client, _signal, projectId) => client.samples(projectId),
  always,
);

export const [, useSampledFile] = query(
  (projectId: string, area: string, path: string) =>
    [...keys.samples(projectId), "file", area, path] as const,
  (client, _signal, projectId, area, path) => client.sampledFile(projectId, area, path),
);

export const [, useChangeSamples] = query(
  (topicId: string) => [...keys.topic(topicId), "samples"] as const,
  (client, _signal, topicId) => client.changeSamples(topicId),
);

export const looking = (projectId: string) => ["look", projectId] as const;

export const useLookAt = change((client, projectId: string) => ({
  ...inNoLine,
  mutationKey: looking(projectId),
  mutationFn: (area: string) => client.lookAt(projectId, area),
  onSettled: refresh(keys.samples(projectId)),
}));

export const lookingAtChange = (topicId: string) => ["look at change", topicId] as const;

export const useLookAtChange = change((client, topicId: string) => ({
  ...inNoLine,
  mutationKey: lookingAtChange(topicId),
  mutationFn: () => client.lookAtChange(topicId),
  onSettled: refresh([...keys.topic(topicId), "samples"]),
}));
