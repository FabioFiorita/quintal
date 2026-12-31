export function en<const Name extends string>(name: Name) {
  return {
    "onboarding.back": "Back",
    "onboarding.continue": "Continue",
    "onboarding.foundUs.appStore": "App Store",
    "onboarding.foundUs.friendOrFamily": "A friend or family member",
    "onboarding.foundUs.google": "Google",
    "onboarding.foundUs.instagram": "Instagram",
    "onboarding.foundUs.lead": `${name} is made by one person, so this really helps.`,
    "onboarding.foundUs.somewhereElse": "Somewhere else",
    "onboarding.foundUs.tiktok": "TikTok",
    "onboarding.foundUs.title": `How did you find ${name}?`,
    "onboarding.foundUs.youtube": "YouTube",
    "onboarding.pickAny": "Pick any, or none.",
    "onboarding.position": "Step {{position}} of {{total}}",
    "onboarding.problem.missing": "Pick one to go on.",
    "onboarding.problem.tooFew": "Pick a few more.",
    "onboarding.problem.tooMany": "Pick up to {{max}}.",
    "onboarding.problem.unknownOption": "Pick one from the list.",
    "onboarding.signIn": "I already have an account",
    "onboarding.start": "Get started",
  } as const;
}
