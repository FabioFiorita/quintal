import type { PorcelainClient } from "@porcelain/client";
import { fetch } from "expo/fetch";
import { z } from "zod";
import type { World } from "./starting-points.ts";
import type { Target } from "./features/topic/place.ts";

const id = z.uuid();
const worldSchema = z.object({
  email: z.string(),
  password: z.string(),
  code: z.string(),
  harbor: z.string(),
  topics: z.object({
    seat: id,
    search: id,
    reminders: id,
    maps: id,
    legend: id,
    limit: id,
    screens: id,
    crossing: id,
    overtime: id,
    storm: id,
  }),
});

const linkTo = (path: string, target: Target | { tab?: string } | { area: string }) => {
  const words = Object.entries(target).flatMap(([key, value]) =>
    value === undefined ? [] : [`${key}=${encodeURIComponent(String(value))}`],
  );
  return words.length > 0 ? `${path}?${words.join("&")}` : path;
};

export async function sampleIdToken(address: string, person: readonly unknown[]) {
  const answer = await fetch(`${address}/start/id-token`, {
    method: "POST",
    body: JSON.stringify(person),
  });
  return z.string().parse(await answer.json());
}

export interface Reach {
  readonly address: string | undefined;
  readonly client: PorcelainClient;
  readonly refresh: () => Promise<void>;
}

export async function openWorld({
  address = "",
  client,
  refresh,
}: Reach): Promise<Omit<World, "organize" | "notify"> & { topics: World["topics"] }> {
  const answer = await fetch(`${address}/start/world`);
  const { topics, code, harbor, ...person } = worldSchema.parse(await answer.json());
  if (!(await client.session())) await client.signIn(person);
  await refresh();
  return {
    client,
    topics,
    signOut: async () => {
      await client.signOut();
      await refresh();
    },
    turnOff: async () => {
      await fetch(`${address}/start/computer-off`);
    },
    harbor,
    code: (place = {}) => linkTo(code, place),
    patterns: (area) => linkTo(code.replace(/code$/, "patterns"), { area }),
    topic: (topic, target = {}) => linkTo(`/topics/${topics[topic]}`, target),
    proof: (topic, target) => linkTo(`/topics/${topics[topic]}/proof`, target),
  };
}
