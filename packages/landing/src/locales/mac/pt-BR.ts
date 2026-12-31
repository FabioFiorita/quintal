import type { en } from "./en.ts";

export function ptBR<const Name extends string>(name: Name) {
  return {
    "download.button": `Baixar o ${name} {{version}}`,
    "download.checking": "Procurando a versão mais recente…",
    "download.description": `Baixe o ${name} para o seu Mac.`,
    "download.failed": `O ${name} não conseguiu encontrar a versão mais recente agora.`,
    "download.install": `Abra o arquivo baixado e mova o ${name} para a pasta Aplicativos.`,
    "download.notYet.lead": `Enquanto isso, use o ${name} no navegador.`,
    "download.notYet.title": "O app para Mac ainda não saiu",
    "download.notYet.web": `Abrir o ${name} na web`,
    "download.requirement": "Para Macs com Apple Silicon.",
    "download.title": `${name} para Mac`,
    "privacy.services.github": "download e atualizações do app para Mac",
  } as const satisfies Record<keyof ReturnType<typeof en>, string>;
}
