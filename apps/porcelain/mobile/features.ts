import { startingPointMap } from "@quintal/api/client/local";
import { startingPoints } from "./src/starting-points.ts";

export const features = () => ({ startingPoints: startingPointMap(startingPoints) });
