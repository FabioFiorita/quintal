import { doseChange } from "../doses/keys.ts";

export const peopleKey = ["capshug", "people"] as const;

export const personChange = {
  mutationKey: ["capshug", "person-change"],
  scope: doseChange.scope,
} as const;
