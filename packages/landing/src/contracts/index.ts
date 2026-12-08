import { z } from "zod";

export const callToActionPlaces = ["hero", "price", "final", "sticky"] as const;
export type CallToActionPlace = (typeof callToActionPlaces)[number];

type Codes = readonly [string, ...string[]];

export function landingEventSchemas<const Actions extends Codes, const Choices extends Codes>({
  actions,
  choices,
}: {
  actions: Actions;
  choices: Choices;
}) {
  return {
    call_to_action_clicked: z.object({
      place: z.enum(callToActionPlaces),
      action: z.enum(actions),
    }),
    hero_choice_chosen: z.object({ choice: z.enum(choices) }),
  };
}

export interface CallToActionClick<Action extends string = string> {
  place: CallToActionPlace;
  action: Action;
}

export function yearlyPerMonth(locale: string, plan: { currency: string; yearly: number }) {
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: plan.currency });
  return money.format(Math.round((plan.yearly / 12) * 100) / 100);
}
