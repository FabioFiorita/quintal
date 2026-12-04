import type en from "../en/translation.ts";

export default {
  "verifyEmail.subject": "Confirme seu e-mail no Capshug",
  "verifyEmail.body":
    "Boas-vindas ao Capshug. Abra este link para confirmar o seu e-mail:\n\n{{link}}\n\nSe você não criou uma conta no Capshug, pode ignorar este e-mail.",
  "resetEmail.subject": "Redefina sua senha do Capshug",
  "resetEmail.body":
    "Abra este link para criar uma senha nova no Capshug. Ele vale uma vez, por 1 hora:\n\n{{link}}\n\nSe você não pediu, pode ignorar este e-mail. Sua senha continua a mesma.",
} as const satisfies Record<keyof typeof en, string>;
