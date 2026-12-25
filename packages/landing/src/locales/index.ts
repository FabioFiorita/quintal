import { en } from "./en.ts";
import { ptBR } from "./pt-BR.ts";

export function siteWording<const Name extends string>(name: Name) {
  return { en: en(name), "pt-BR": ptBR(name) };
}

export type SiteWordingKey = keyof ReturnType<typeof en>;
