import type { en } from "./en.ts";

export const ptBR = {
  "notifications.title": "Notificações",
  "notifications.on": "Ativadas",
  "notifications.off": "Desativadas",
  "notifications.notAsked": "Ainda não pedidas",
  "notifications.turnOn": "Ativar notificações",
  "notifications.openSettings": "Abrir ajustes do aparelho",
} as const satisfies Record<keyof typeof en, string>;
