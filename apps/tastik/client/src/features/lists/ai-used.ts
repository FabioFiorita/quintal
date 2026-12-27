import { useSavedChanges } from "@quintal/ui/hooks/use-saved-changes";
import { hashKey, type MutationKey } from "@tanstack/react-query";
import { aiReading, smartAddChange } from "./keys.ts";

export const aiFeatures = ["smart_add", "organize", "list_chat"] as const;
type AiFeature = (typeof aiFeatures)[number];

const features = new Map<string, AiFeature>([
  [hashKey(smartAddChange.mutationKey), "smart_add"],
  [hashKey(aiReading.previewItems.mutationKey), "smart_add"],
  [hashKey(aiReading.organize.mutationKey), "organize"],
  [hashKey(aiReading.listChat.mutationKey), "list_chat"],
]);

export function aiFeatureUsed(mutationKey: MutationKey | undefined) {
  return mutationKey && features.get(hashKey(mutationKey));
}

interface AiAnalytics {
  record(event: "ai_used", properties: { feature: AiFeature }): void;
}

export function RecordAiUsed({ analytics }: { analytics: AiAnalytics }) {
  useSavedChanges((mutationKey) => {
    const feature = aiFeatureUsed(mutationKey);
    if (feature) analytics.record("ai_used", { feature });
  });
  return null;
}
