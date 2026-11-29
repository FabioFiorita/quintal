import type en from "../en/translation.ts";

export default {
  "app.title": "Olá",
  "app.unexpectedError": "Algo deu errado.",
  "app.retry": "Tentar novamente",
  "greetings.title": "Saudações",
  "greetings.name": "Nome",
  "greetings.add": "Adicionar saudação",
  "greetings.adding": "Adicionando…",
  "greetings.addFailure": "Não foi possível adicionar a saudação. Tente novamente.",
  "greetings.recent": "Saudações recentes",
  "greetings.loading": "Carregando saudações…",
  "greetings.loadFailure": "Não foi possível carregar as saudações.",
  "greetings.retry": "Tentar novamente",
  "greetings.empty": "Nenhuma saudação ainda.",
  "greetings.invalidName": "Digite um nome entre 1 e 80 caracteres.",
  "greetings.export": "Exportar",
  "greetings.exporting": "Exportando…",
  "greetings.exportSaved": "Arquivo salvo em {{location}}.",
  "greetings.exportFailed": "Não foi possível exportar as saudações. Tente novamente.",
  "greetings.message": "Olá, {{name}}!",
} as const satisfies Record<keyof typeof en, string>;
