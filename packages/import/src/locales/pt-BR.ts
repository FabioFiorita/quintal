import type { en } from "./en.ts";

export function ptBR<const Name extends string>(name: Name) {
  return {
    "import.bringingBody": `Leva alguns segundos. Deixe o ${name} aberto até terminar.`,
    "import.continue": "Continuar",
    "import.notNow": "Agora não",
    "import.offerLater": "Você também pode fazer isso depois em Ajustes.",
    "import.tryAgain": "Tentar de novo",
    "welcomeBack.accountSignInTitle": "Entre na sua conta",
    "welcomeBack.accountTitle": "Crie sua conta",
    "welcomeBack.continue": "Ver o que mudou",
    "welcomeBack.createAccount": "Ir para a conta",
    "welcomeBack.noteHeading": "Um recado do Fábio",
    "welcomeBack.noteRebuild": `A versão antiga chegou a limites que dificultavam corrigir falhas de sincronização e lançar novidades. Recriei o ${name} do zero com tudo o que aprendi desde então, para ele ficar mais confiável e evoluir muito mais rápido.`,
    "welcomeBack.proNote":
      "Já comprou o Pro? Ele continua valendo. Você restaura logo depois de entrar na sua conta.",
    "welcomeBack.signature": `Fábio, criador do ${name}`,
    "welcomeBack.title": "Que bom ter você de volta",
    "welcomeBack.whatsNewTitle": "Por que uma conta, e o que há de novo",
  } as const satisfies Record<keyof ReturnType<typeof en>, string>;
}
