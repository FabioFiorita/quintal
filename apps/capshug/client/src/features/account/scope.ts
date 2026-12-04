import { offlineScope } from "@quintal/api/client";
import { doseChange } from "../doses/keys.ts";

export const accountScope = offlineScope("capshug", doseChange.mutationKey);
