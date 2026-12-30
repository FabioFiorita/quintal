import type { en } from "./en.ts";

export function ptBR<const Name extends string>(name: Name) {
  return {
    "account.subscription": "Assinatura",
    "app.title": `${name}`,
    "deleteAccount.keepsRenewing": "Sua assinatura continua sendo renovada até você cancelar.",
    "paywall.checkAgain": "Já assinei",
    "paywall.loadFailure": "Os planos não carregaram.",
    "paywall.monthly": "{{price}} por mês",
    "paywall.notYet": `O ${name} ainda não encontrou uma assinatura nesta conta. Se você acabou de assinar, verifique de novo daqui a pouco.`,
    "paywall.purchaseFailed": "A compra não foi concluída. Tente de novo.",
    "paywall.restore": "Restaurar compras",
    "paywall.restoreFailed": `O ${name} não conseguiu restaurar suas compras. Tente de novo.`,
    "paywall.subscribe": "Assinar",
    "paywall.yearlyTrial": "{{price}} por ano, primeira semana grátis",
    "proQuestion.backBody": "Você já pode usar tudo nesta conta.",
    "proQuestion.backTitle": "Seu Pro está de volta",
    "proQuestion.body": "Ele continua valendo. Restaure com a Conta Apple que você usou na compra.",
    "proQuestion.continue": "Continuar",
    "proQuestion.neverHad": "Não tinha o Pro",
    "proQuestion.noneBody":
      "Se você comprou com outra Conta Apple, entre com ela na App Store e tente de novo.",
    "proQuestion.noneTitle": "Nenhum Pro nesta Conta Apple",
    "proQuestion.title": "Você já tinha o Pro?",
    "subscription.checkFailed": `O ${name} não conseguiu verificar sua assinatura agora. Tente de novo.`,
    "subscription.ends": "Sua assinatura termina em {{date}}.",
    "subscription.forGood": "Sua assinatura não tem data para terminar.",
    "subscription.manage": "Gerenciar assinatura",
    "subscription.monthly": "Plano mensal",
    "subscription.renews": "Sua assinatura renova em {{date}}.",
    "subscription.trialEnds":
      "Sua semana grátis termina em {{date}}, e seu plano começa nesse dia.",
    "subscription.yearly": "Plano anual",
    "trialEmail.heading": "Sua semana grátis está acabando",
    "trialEmail.intro": `Sua semana grátis do ${name} termina em {{date}}, e seu plano começa nesse dia.`,
    "trialEmail.keep": `Se quiser continuar com o ${name}, não precisa fazer nada.`,
    "trialEmail.manageOnPhone":
      "Você gerencia sua assinatura nos Ajustes do iPhone ou iPad: toque no seu nome e depois em Assinaturas.",
    "trialEmail.openSubscriptions": "Abrir Assinaturas",
    "trialEmail.preheader": "Seu plano começa em {{date}}.",
    "trialEmail.subject": `Sua semana grátis do ${name} termina em {{date}}`,
  } as const satisfies Record<keyof ReturnType<typeof en>, string>;
}
