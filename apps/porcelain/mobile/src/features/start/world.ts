import { porcelain, type PorcelainClient } from "@porcelain/client";
import type { QueryClient } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { fetch } from "expo/fetch";
import { z } from "zod";
import type { World } from "../../starting-points.ts";
import type { Target } from "../topic/place.ts";

const id = z.uuid();
const worldSchema = z.object({
  email: z.string(),
  password: z.string(),
  samples: z.string(),
  asks: z.string(),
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

const linkTo = (path: string, target: Target | { area: string }) => {
  const words = Object.entries(target).flatMap(([key, value]) =>
    value === undefined ? [] : [`${key}=${encodeURIComponent(String(value))}`],
  );
  return words.length > 0 ? `${path}?${words.join("&")}` : path;
};

export interface Reach {
  readonly address: string | undefined;
  readonly client: PorcelainClient;
  readonly queries: QueryClient;
}

export async function openWorld({
  address = "",
  client,
  queries,
}: Reach): Promise<Omit<World, "organize" | "notify"> & { topics: World["topics"] }> {
  const readSession = () => queries.invalidateQueries({ queryKey: porcelain.sessionKey });
  const answer = await fetch(`${address}/start/world`);
  const { topics, samples, asks, ...person } = worldSchema.parse(await answer.json());
  if (!(await client.session())) {
    await client.signIn(person);
    await readSession();
  }
  void queries.invalidateQueries();
  return {
    topics,
    forget: async () => {
      await client.signOut();
      await readSession();
    },
    turnOff: async () => {
      await fetch(`${address}/start/computer_off`);
    },
    asks,
    samples: (area) => linkTo(samples, area ? { area } : {}),
    topic: (topic, target = {}) => linkTo(`/topics/${topics[topic]}`, target),
    proof: (topic, target) => linkTo(`/topics/${topics[topic]}/proof`, target),
  };
}

export function underneath(link: string, beside: boolean): readonly [Href, ...Href[]] {
  if (link === "/") return ["/"];
  if (link === "/account") return ["/", "/account"];
  const [path = "", words] = link.split("?");
  const params = Object.fromEntries(new URLSearchParams(words));
  const [, kind, id = ""] = path.split("/");
  if (kind === "projects") {
    const pathname = path.endsWith("/ask")
      ? "/projects/[projectId]/ask"
      : "/projects/[projectId]/samples";
    return ["/", { pathname, params: { projectId: id, ...params } }];
  }
  const topicId = id;
  const proof = path.endsWith("/proof") && !beside;
  const topic: Href = {
    pathname: "/topics/[topicId]",
    params: proof ? { topicId } : { topicId, ...params },
  };
  if (!proof) return ["/", topic];
  return ["/", topic, { pathname: "/topics/[topicId]/proof", params: { topicId, ...params } }];
}
