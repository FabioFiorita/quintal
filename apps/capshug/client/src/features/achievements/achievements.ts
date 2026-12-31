import { capshug } from "../../product.ts";
import { achievementsKey } from "../../keys.ts";

export const [achievementsQueryOptions, useAchievements] = capshug.query(
  achievementsKey,
  (client, signal) => client.achievements(signal),
);
