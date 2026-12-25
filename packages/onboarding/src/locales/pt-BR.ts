import type { en } from "./en.ts";

export const ptBR = {
  "onboarding.back": "Voltar",
  "onboarding.continue": "Continuar",
  "onboarding.foundUs.google": "Google",
  "onboarding.foundUs.instagram": "Instagram",
  "onboarding.foundUs.tiktok": "TikTok",
  "onboarding.foundUs.youtube": "YouTube",
  "onboarding.position": "Etapa {{position}} de {{total}}",
  "onboarding.signIn": "Já tenho conta",
  "onboarding.start": "Começar",
} as const satisfies Record<keyof typeof en, string>;
