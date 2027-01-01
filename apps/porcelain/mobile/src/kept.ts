import { orders, porcelainOnboarding } from "@porcelain/client";
import {
  type CommentTarget,
  commentTargetSchema,
  sampleCommentSchema,
  themes,
} from "@porcelain/contracts";
import { languageChoices } from "@porcelain/i18n";
import { keptOnDevice, useKeptOnDevice } from "@quintal/api/client";
import type { Locale } from "@quintal/i18n/locales";
import { keptUntilSignOut } from "@quintal/onboarding/client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";

const lookSchema = z.object({ theme: z.enum(themes), language: z.enum(languageChoices) });
export type Look = z.infer<typeof lookSchema>;
const firstLook: Look = { theme: "system", language: "system" };

export const look = keptOnDevice(AsyncStorage, "porcelain.look", {
  start: firstLook,
  read: (saved) => lookSchema.safeParse(saved).data,
});

const orderSchema = z.enum(orders);

export const changesOrder = keptOnDevice(AsyncStorage, "porcelain.changes", {
  start: orders[0],
  read: (saved) => orderSchema.safeParse(saved).data,
});

export const usage = keptOnDevice(AsyncStorage, "porcelain.usage", {
  start: true,
  read: (saved) => z.boolean().safeParse(saved).data,
});

const isTarget = (saved: unknown) => commentTargetSchema.safeParse(saved).success;

const draftSchema = z.object({
  id: z.string(),
  topicId: z.string(),
  target: z.custom<CommentTarget>(isTarget).optional(),
  body: z.string(),
});
export type Draft = z.infer<typeof draftSchema>;

const keptSampleCommentSchema = sampleCommentSchema.extend({ projectId: z.string() });
export type KeptSampleComment = z.infer<typeof keptSampleCommentSchema>;

export const { onboarding, drafts, sampleComments, forgetOnSignOut } = keptUntilSignOut(
  AsyncStorage,
  ({ journey, value }) => ({
    onboarding: journey(porcelainOnboarding),
    drafts: value("porcelain.drafts", z.array(draftSchema)),
    sampleComments: value("porcelain.samples", z.array(keptSampleCommentSchema)),
  }),
);

export const useKeptSampleComments = () => useKeptOnDevice(sampleComments);
export const useDrafts = () => useKeptOnDevice(drafts);
export const useChangesOrder = () => useKeptOnDevice(changesOrder);
export const useSharesUsage = () => useKeptOnDevice(usage) ?? true;
export const useLook = () => useKeptOnDevice(look);

export function useChosenLocale(ofPhone: Locale): Locale {
  const { language } = useLook() ?? firstLook;
  return language === "system" ? ofPhone : language;
}

export const changeLook = (changes: Partial<Look>) =>
  look.save({ ...(look.current() ?? firstLook), ...changes });
