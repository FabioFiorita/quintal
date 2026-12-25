import { z } from "zod";
import { deviceIdSchema } from "@quintal/api/contracts";
import { spaced } from "@quintal/api/contracts/rules";
import { text, timeZoneSchema } from "../medicines/schemas.ts";
import { limits } from "../medicines/values.pure.ts";

const personName = text(limits.personNameLength).describe("What the account holder calls them.");

export function personNameProblem(name: string) {
  const { length } = spaced(name);
  if (length === 0) return { kind: "missingName" } as const;
  const max = limits.personNameLength;
  return length > max ? ({ kind: "tooLong", max } as const) : null;
}

export const personSchema = z.object({
  id: z.uuid(),
  name: z.string().describe("Empty for the account holder."),
  isSelf: z.boolean().describe("The account holder, who can't be renamed or deleted."),
  timeZone: timeZoneSchema.describe(
    "The account holder's follows the phone; another person's only changes when edited.",
  ),
});

export const peopleSchema = z
  .array(personSchema)
  .max(limits.peoplePerAccount)
  .describe(
    "The account holder first, then the others in the order they were added. Empty before the first medicine or person.",
  );

export const createPersonSchema = z.object({
  id: deviceIdSchema.describe("Sending the same create twice returns the person made first."),
  name: personName,
  timeZone: timeZoneSchema.optional().describe("Left out, the account holder's."),
});

export const updatePersonSchema = z.object({
  name: personName.optional(),
  timeZone: timeZoneSchema
    .optional()
    .describe("Doses not yet due follow it: an 08:00 dose becomes 08:00 there."),
});

export const personQuerySchema = z.object({
  personId: z
    .uuid()
    .optional()
    .describe(
      "Narrows the answer to one person, on their wall calendar; one the account doesn't have answers 404. Left out, everyone in the account is included: today on the account holder's calendar, history and reports with each dose on the day it had for the person taking it.",
    ),
});

export type Person = z.infer<typeof personSchema>;
export type People = z.infer<typeof peopleSchema>;
export type CreatePerson = z.input<typeof createPersonSchema>;
export type UpdatePerson = z.input<typeof updatePersonSchema>;
export type PersonQuery = z.input<typeof personQuerySchema>;
