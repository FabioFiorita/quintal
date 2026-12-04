import { offlineScope } from "@quintal/api/client";
import { itemChange } from "../lists/keys.ts";

export const accountScope = offlineScope("tastik", itemChange.mutationKey);
