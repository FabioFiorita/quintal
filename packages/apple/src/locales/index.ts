import { en } from "./en.ts";
import { ptBR } from "./pt-BR.ts";

export function widgetWording<const Name extends string>(name: Name) {
  return { en: en(name), "pt-BR": ptBR(name) };
}
