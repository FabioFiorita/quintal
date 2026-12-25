import type { en } from "./en.ts";

export const ptBR = {
  "app.retry": "Tentar de novo",
  "app.unexpectedError": "Algo deu errado.",
  "discard.confirm": "Descartar",
  "discard.detail": "Suas alterações ainda não foram salvas.",
  "discard.keep": "Continuar editando",
  "discard.title": "Descartar alterações?",
} as const satisfies Record<keyof typeof en, string>;
