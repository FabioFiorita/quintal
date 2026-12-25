import type { en } from "./en.ts";

export const ptBR = {
  "app.cancel": "Cancelar",
  "app.close": "Fechar",
  "app.retry": "Tentar de novo",
  "app.unexpectedError": "Algo deu errado.",
  "app.whichNumber": "Você quis dizer {{one}} ou {{other}}?",
  "discard.confirm": "Descartar",
  "discard.detail": "Suas alterações ainda não foram salvas.",
  "discard.keep": "Continuar editando",
  "discard.title": "Descartar alterações?",
} as const satisfies Record<keyof typeof en, string>;
