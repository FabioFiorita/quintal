import type { Href } from "expo-router";
import { fetch } from "expo/fetch";
import { z } from "zod";
import { connectTo, queries } from "../../machine.ts";
import type { World } from "../../starting-points.ts";
import type { Target } from "../topic/place.ts";

const address = "http://localhost:4940";

const id = z.uuid();
const worldSchema = z.object({
  token: z.string(),
  samples: z.string(),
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

export async function openWorld(): Promise<Omit<World, "forget" | "organize">> {
  const answer = await fetch(`${address}/start/world`);
  const { token, topics, samples } = worldSchema.parse(await answer.json());
  await connectTo({ address, token });
  void queries.invalidateQueries();
  return {
    topics,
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
    return [
      "/",
      { pathname: "/projects/[projectId]/samples", params: { projectId: id, ...params } },
    ];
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
