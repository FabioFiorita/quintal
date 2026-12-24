export interface LandingAction<Action extends string = string> {
  label: string;
  href: string;
  action: Action;
}

export interface ComingSoon {
  label: string;
  href?: undefined;
}

export type LandingOffer<Action extends string = string> = LandingAction<Action> | ComingSoon;

export interface PlansCopy {
  title: string;
  yearly: { name: string; price: string; perMonth: string; badge: string };
  monthly: { name: string; price: string; note: string };
  includes: { title: string; features: readonly string[] };
  trial: { title: string; steps: readonly { when: string; what: string }[] };
  cancel: string;
  where: string;
}

export interface Question {
  question: string;
  answer: string;
  link?: { text: string; href: string };
}
