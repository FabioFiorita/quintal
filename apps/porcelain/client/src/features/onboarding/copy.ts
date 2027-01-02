import type { Translate } from "@porcelain/i18n";
import type { OnboardingCopy } from "@quintal/onboarding/contracts";
import {
  agentName,
  firstRunAgents,
  type FirstRunAnswers,
  type PorcelainOnboarding,
} from "./flow.ts";

export function onboardingCopy(t: Translate): OnboardingCopy<PorcelainOnboarding> {
  return {
    steps: {
      promise: { title: t("onboarding.promise.title"), lead: t("onboarding.promise.lead") },
      agents: {
        title: t("onboarding.agents.title"),
        lead: t("onboarding.agents.lead"),
        options: { ...firstRunAgents, another: t("onboarding.agents.another") },
        replies: {
          claude_code: t("onboarding.agents.claudeCode.reply"),
          codex: t("onboarding.agents.codex.reply"),
          t3_code: t("onboarding.agents.t3Code.reply"),
          another: t("onboarding.agents.another.reply"),
        },
      },
      try_review: {
        title: t("onboarding.try.title"),
        lead: t("onboarding.try.lead"),
        nudge: t("onboarding.try.nudge"),
      },
      gets_in_way: {
        title: t("onboarding.getsInWay.title"),
        lead: t("onboarding.pickAny"),
        options: {
          too_much_code: t("onboarding.getsInWay.tooMuchCode"),
          is_it_true: t("onboarding.getsInWay.isItTrue"),
          away: t("onboarding.getsInWay.away"),
          copying: t("onboarding.getsInWay.copying"),
          losing_place: t("onboarding.getsInWay.losingPlace"),
        },
        replies: {
          too_much_code: t("onboarding.getsInWay.tooMuchCode.reply"),
          is_it_true: t("onboarding.getsInWay.isItTrue.reply"),
          away: t("onboarding.getsInWay.away.reply"),
          copying: t("onboarding.getsInWay.copying.reply"),
          losing_place: t("onboarding.getsInWay.losingPlace.reply"),
        },
      },
      how_it_goes: { title: t("onboarding.howItGoes.title"), action: t("signUp.submit") },
      save_reviews: {
        title: t("signUp.title"),
        lead: t("account.lead"),
        signIn: {
          title: t("onboarding.saveReviews.signInTitle"),
          lead: t("onboarding.saveReviews.signInLead"),
        },
      },
    },
  };
}

export function howItGoes(t: Translate, answers: FirstRunAnswers) {
  const agent = agentName(t, answers);
  return [
    {
      glyph: "computer",
      title: t("onboarding.howItGoes.link"),
      body: t("onboarding.howItGoes.link.body"),
    },
    {
      glyph: "agent",
      title: t("onboarding.howItGoes.write", { agent }),
      body: t("onboarding.howItGoes.write.body"),
    },
    {
      glyph: "proof",
      title: t("onboarding.howItGoes.check"),
      body: t("onboarding.howItGoes.check.body"),
    },
    {
      glyph: "phone",
      title: t("onboarding.howItGoes.read"),
      body: t("onboarding.howItGoes.read.body"),
    },
    {
      glyph: "send",
      title: t("onboarding.howItGoes.answer"),
      body: t("onboarding.howItGoes.answer.body", { agent }),
    },
  ] as const;
}
