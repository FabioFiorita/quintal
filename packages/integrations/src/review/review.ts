import { z } from "zod";

export interface StoreReview {
  isAvailable(): Promise<boolean>;
  requestReview(): Promise<void>;
}

export interface ReviewStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
}

interface ReviewPacing {
  readonly minActions?: number;
  readonly cooldownDays?: number;
}

export type ReviewRule = ReviewPacing &
  (
    | { readonly minDistinctDays: number; readonly minDaysSinceFirstAction?: never }
    | { readonly minDaysSinceFirstAction: number; readonly minDistinctDays?: never }
  );

export interface ReviewPromptOptions {
  readonly review: StoreReview;
  readonly storage: ReviewStorage;
  readonly rule: ReviewRule;
  readonly now?: () => Date;
}

export interface ReviewPrompt {
  recordAction(): Promise<void>;
}

const reviewStorageKey = "store-review";

const localDayPattern = /^\d{4}-\d{2}-\d{2}$/;

const progressSchema = z.object({
  actions: z.number().int().nonnegative(),
  days: z.array(z.string().regex(localDayPattern)),
  lastPromptedOn: z.string().regex(localDayPattern).optional(),
});

type Progress = z.infer<typeof progressSchema>;

const millisecondsPerDay = 86_400_000;

function localDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function daysBetween(from: string, to: string) {
  const [fromYear = 0, fromMonth = 1, fromDay = 1] = from.split("-").map(Number);
  const [toYear = 0, toMonth = 1, toDay = 1] = to.split("-").map(Number);
  const start = Date.UTC(fromYear, fromMonth - 1, fromDay);
  const end = Date.UTC(toYear, toMonth - 1, toDay);
  return Math.round((end - start) / millisecondsPerDay);
}

function parseProgress(stored: string | null): Progress {
  if (stored === null) return { actions: 0, days: [] };
  try {
    const parsed = progressSchema.safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data : { actions: 0, days: [] };
  } catch {
    return { actions: 0, days: [] };
  }
}

export function createReviewPrompt({
  review,
  storage,
  rule,
  now = () => new Date(),
}: ReviewPromptOptions): ReviewPrompt {
  const minActions = rule.minActions ?? 10;
  const cooldownDays = rule.cooldownDays ?? 180;
  const daysKept = rule.minDistinctDays ?? 1;

  const engaged = ({ actions, days }: Progress, today: string) => {
    if (actions < minActions) return false;
    if (rule.minDistinctDays !== undefined) return days.length >= rule.minDistinctDays;
    const [first] = days;
    return first !== undefined && daysBetween(first, today) >= rule.minDaysSinceFirstAction;
  };

  const due = (progress: Progress, today: string) =>
    progress.lastPromptedOn === undefined
      ? engaged(progress, today)
      : daysBetween(progress.lastPromptedOn, today) >= cooldownDays;

  const save = (progress: Progress) => storage.setItem(reviewStorageKey, JSON.stringify(progress));

  const record = async () => {
    const today = localDay(now());
    const before = parseProgress(await storage.getItem(reviewStorageKey));
    const counted = before.days.includes(today) || before.days.length >= daysKept;
    const progress: Progress = {
      ...before,
      actions: Math.min(before.actions + 1, minActions),
      days: counted ? before.days : [...before.days, today],
    };
    await save(progress);
    if (!due(progress, today) || !(await review.isAvailable())) return;
    await review.requestReview();
    await save({ ...progress, lastPromptedOn: today });
  };

  let queue = Promise.resolve();
  return {
    recordAction() {
      queue = queue.then(record).catch(() => undefined);
      return queue;
    },
  };
}
