import { contextBridge, ipcRenderer } from "electron";
import { factsIn } from "../contracts/window-facts.ts";
import type { DesktopBridge } from "../web/bridge.ts";

export const ask =
  <Answer>(channel: string) =>
  (input?: unknown): Promise<Answer> =>
    ipcRenderer.invoke(channel, input);

function hear<Value>(channel: string, listener: (value: Value) => void) {
  const receive = (_event: unknown, value: Value) => listener(value);
  ipcRenderer.on(channel, receive);
  return () => void ipcRenderer.removeListener(channel, receive);
}
export function exposeDesktop(own: Readonly<Record<string, object>> = {}) {
  const { titleBar, version, server } = factsIn(process.argv);
  const bridge: DesktopBridge = {
    titleBar,
    server,
    session: { get: ask("session:get"), set: ask("session:set") },
    signIn: {
      start: ask("sign-in:start"),
      cancel: () => void ipcRenderer.invoke("sign-in:cancel"),
    },
    updates: {
      running: version,
      read: ask("updates:read"),
      check: ask("updates:check"),
      install: ask("updates:install"),
      onState: (listener) => hear("updates:state", listener),
    },
    onOpen: (listener) => {
      hear("app:open", listener);
    },
  };
  for (const [name, given] of Object.entries({ ...own, desktopApp: bridge })) {
    contextBridge.exposeInMainWorld(name, given);
  }
}
