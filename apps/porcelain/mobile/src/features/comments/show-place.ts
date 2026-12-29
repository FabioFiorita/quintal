import { placeOfComment, useChanges } from "@porcelain/client";
import type { CommentTarget } from "@porcelain/contracts";
import { useRouter } from "expo-router";
import { useRoomyScreen } from "../../ui/index.ts";
import { type Target, written } from "../topic/place.ts";

export function useShowPlace(topicId: string, over: "proof" | undefined) {
  const router = useRouter();
  const beside = useRoomyScreen();
  const files = useChanges(topicId, "topic").data?.files;
  const targetOf = (target: CommentTarget, comment: string | undefined): Target | undefined => {
    if (target.on === "topic" && target.commit) return { commit: target.commit };
    const place = placeOfComment({ target }, files ?? []);
    if (!place) return target.on === "lines" ? { path: target.path, comment } : undefined;
    if (place.path) return { path: place.path, scope: "topic", comment };
    const seconds = target.on === "evidence" ? target.seconds : undefined;
    return { ...place, ...(seconds ? { play: `${seconds}@${Date.now()}` } : {}) };
  };
  const show = (target: Target) => {
    const topic = "/topics/[topicId]";
    const params = { topicId, ...written(target) };
    if (beside) return router.dismissTo({ pathname: topic, params });
    if (over) return router.dismissTo({ pathname: `${topic}/proof`, params });
    router.dismissTo({ pathname: topic, params: { topicId } });
    router.navigate({ pathname: `${topic}/proof`, params });
  };
  return { targetOf, show };
}
