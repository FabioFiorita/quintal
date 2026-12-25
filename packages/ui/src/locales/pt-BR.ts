import type { en } from "./en.ts";

export const ptBR = {
  "app.cancel": "Cancelar",
  "app.close": "Fechar",
  "app.optionsFor": "Opções de {{name}}",
  "app.retry": "Tentar de novo",
  "app.unexpectedError": "Algo deu errado.",
  "app.whichNumber": "Você quis dizer {{one}} ou {{other}}?",
  "dictation.error.failed": "Parou de ouvir. Tente de novo ou digite.",
  "dictation.error.no_speech": "Nada foi ouvido. Tente de novo ou digite.",
  "discard.confirm": "Descartar",
  "discard.detail": "Suas alterações ainda não foram salvas.",
  "discard.keep": "Continuar editando",
  "discard.title": "Descartar alterações?",
  "offline.needsConnection":
    "Essa mudança precisa de conexão. Tente de novo quando estiver online.",
} as const satisfies Record<keyof typeof en, string>;
