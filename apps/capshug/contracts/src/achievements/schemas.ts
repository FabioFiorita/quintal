import { z } from "zod";
import { instant } from "../medicines/schemas.ts";
import { badges } from "./values.pure.ts";

const count = z.int().min(0);

const earnedBadgeSchema = z.object({
  badge: z.enum(badges),
  earnedAt: instant.describe("When the server first saw the badge reached. It never changes."),
});

const trackProgressSchema = z.object({
  current: count,
  next: z
    .object({ badge: z.enum(badges), target: z.int().min(1) })
    .nullable()
    .describe(
      "The lowest badge of the track not earned yet; null once every badge of the track is earned.",
    ),
});

export const achievementsSchema = z.object({
  earned: z
    .array(earnedBadgeSchema)
    .describe(
      "Every badge the account earned, oldest first. A badge stays earned when the count behind it drops later.",
    ),
  progress: z.object({
    onTimeTotal: trackProgressSchema.describe(
      "Scheduled doses taken on time or early, ever: up to 30 minutes after their time.",
    ),
    onTimeStreak: trackProgressSchema.describe(
      "Days in a row up to today with every settled scheduled dose taken on time, the same streak the reports show. A late, missed or skipped dose ends it.",
    ),
    takenTotal: trackProgressSchema.describe(
      "Doses taken, ever, late and as-needed ones included.",
    ),
  }),
});

export type EarnedBadge = z.infer<typeof earnedBadgeSchema>;
export type TrackProgress = z.infer<typeof trackProgressSchema>;
export type Achievements = z.infer<typeof achievementsSchema>;
