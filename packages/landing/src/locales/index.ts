import { en } from "./en.ts";
import { en as macEn } from "./mac/en.ts";
import { ptBR as macPtBR } from "./mac/pt-BR.ts";
import { ptBR } from "./pt-BR.ts";

export function siteWording<const Name extends string>(name: Name) {
  return { en: en(name), "pt-BR": ptBR(name) };
}

export function macWording<const Name extends string>(name: Name) {
  return { en: macEn(name), "pt-BR": macPtBR(name) };
}

export type SiteWordingKey = keyof ReturnType<typeof en>;
export type MacWordingKey = keyof ReturnType<typeof macEn>;
