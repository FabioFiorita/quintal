import { en } from "./en.ts";
import { ptBR } from "./pt-BR.ts";

export function importWording<const Name extends string>(name: Name) {
  return { en: en(name), "pt-BR": ptBR(name) };
}

export type ImportWords = ReturnType<typeof en>;
