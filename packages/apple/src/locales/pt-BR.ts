import type { en } from "./en.ts";

export function ptBR<const Name extends string>(name: Name) {
  return {
    "widget.offline": "Você está offline. Tente de novo quando estiver conectado.",
    "widget.signIn": `Abra o ${name} para entrar`,
  } as const satisfies Record<keyof ReturnType<typeof en>, string>;
}
