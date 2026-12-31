import type { Href } from "expo-router";
import { fetch } from "expo/fetch";
import { z } from "zod";
import { address, porcelain, queries } from "../../porcelain.ts";
import { session } from "../../kept.ts";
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

export async function openWorld(): Promise<Omit<World, "organize">> {
  const answer = await fetch(`${address}/start/world`);
  const { topics, samples, asks, ...person } = worldSchema.parse(await answer.json());
  if (!(await session.saved())) await porcelain.signIn(person);
  void queries.invalidateQueries();
  return {
    topics,
    forget: () => porcelain.signOut(),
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
  if (link === "/settings") return ["/", "/settings"];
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
