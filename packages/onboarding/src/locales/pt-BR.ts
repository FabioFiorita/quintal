import type { en } from "./en.ts";

export function ptBR<const Name extends string>(name: Name) {
  return {
    "onboarding.back": "Voltar",
    "onboarding.continue": "Continuar",
    "onboarding.foundUs.appStore": "App Store",
    "onboarding.foundUs.friendOrFamily": "Amigo ou família",
    "onboarding.foundUs.google": "Google",
    "onboarding.foundUs.instagram": "Instagram",
    "onboarding.foundUs.lead": `O ${name} é feito por uma pessoa só, então isso ajuda muito.`,
    "onboarding.foundUs.somewhereElse": "Outro lugar",
    "onboarding.foundUs.tiktok": "TikTok",
    "onboarding.foundUs.title": `Como você conheceu o ${name}?`,
    "onboarding.foundUs.youtube": "YouTube",
    "onboarding.pickAny": "Escolha quantas quiser, ou nenhuma.",
    "onboarding.position": "Etapa {{position}} de {{total}}",
    "onboarding.problem.missing": "Escolha uma opção para continuar.",
    "onboarding.problem.tooFew": "Escolha mais algumas.",
    "onboarding.problem.tooMany": "Escolha até {{max}}.",
    "onboarding.problem.unknownOption": "Escolha uma opção da lista.",
    "onboarding.signIn": "Já tenho conta",
    "onboarding.start": "Começar",
  } as const satisfies Record<keyof ReturnType<typeof en>, string>;
}
