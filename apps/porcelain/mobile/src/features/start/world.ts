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
  answerId: id,
  topics: z.object({
    seat: id,
    search: id,
    reminders: id,
    maps: id,
    legend: id,
    limit: id,
    screens: id,
    crossing: id,
  }),
});

const linkTo = (path: string, view: string, target: Target) => {
  const words = Object.entries({ view, ...target }).flatMap(([key, value]) =>
    value === undefined ? [] : [`${key}=${encodeURIComponent(String(value))}`],
  );
  return `${path}?${words.join("&")}`;
};

export async function openWorld(): Promise<Omit<World, "forget" | "organize">> {
  const answer = await fetch(`${address}/start/world`);
  const { token, topics, answerId } = worldSchema.parse(await answer.json());
  await connectTo({ address, token });
  void queries.invalidateQueries();
  return {
    topics,
    answerId,
    topic: (topic, view, target = {}) => linkTo(`/topics/${topics[topic]}`, view, target),
    proof: (topic, view, target) => linkTo(`/topics/${topics[topic]}/proof`, view, target),
  };
}

export function underneath(link: string): readonly [Href, ...Href[]] {
  if (link === "/") return ["/"];
  if (link === "/settings") return ["/", "/settings"];
  const [path = "", words] = link.split("?");
  const params = Object.fromEntries(new URLSearchParams(words));
  const topicId = path.split("/")[2] ?? "";
  const proof = path.endsWith("/proof");
  const topic: Href = {
    pathname: "/topics/[topicId]",
    params: proof ? { topicId, view: params.view } : { topicId, ...params },
  };
  if (!proof) return ["/", topic];
  return ["/", topic, { pathname: "/topics/[topicId]/proof", params: { topicId, ...params } }];
}
