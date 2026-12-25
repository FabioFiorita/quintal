import { en } from "./en.ts";
import { ptBR } from "./pt-BR.ts";

export function accountWording<const Name extends string>(name: Name) {
  return { en: en(name), "pt-BR": ptBR(name) };
}

export type AccountWords = ReturnType<typeof en<"App">>;

export type AccountWordingKey = keyof AccountWords;
