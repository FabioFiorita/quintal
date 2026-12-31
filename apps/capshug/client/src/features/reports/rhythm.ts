import { capshug } from "../../product.ts";
import { personRhythmKey, rhythmKey } from "../../keys.ts";

export const [, useRhythm] = capshug.query(
  (personId?: string) => (personId === undefined ? rhythmKey : personRhythmKey(personId)),
  (client, signal, personId) => client.rhythm(signal, personId),
);
