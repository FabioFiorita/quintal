import type { AccountLink, computerAccountSchema } from "@porcelain/contracts";
import type { z } from "zod";
import { DaemonError } from "../../errors.ts";
import { createScheduler } from "../../scheduler.ts";
import { isRefused, type Cloud, type cloudAt } from "./cloud.ts";
import type { Tunnels } from "./cloudflared.ts";
import type { Link, linkFile } from "./link-file.ts";

const seconds = 1000;

export interface AccountParts {
  origin: string;
  machine: { name: string };
  now: () => string;
  file: ReturnType<typeof linkFile>;
  tunnels: Tunnels;
  openDoor: (link: Link) => Promise<{ port: number; close: () => void }>;
  cloudAt: typeof cloudAt;
  onLinked: () => void;
  onUnlinked: () => void;
  pauses?: { collect: number; reopen: number; confirm: number };
}

export type Account = ReturnType<typeof createAccount>;

export function createAccount({
  origin,
  machine,
  now,
  file,
  tunnels,
  openDoor,
  cloudAt: connectTo,
  onLinked,
  onUnlinked,
  pauses = { collect: 1 * seconds, reopen: 30 * seconds, confirm: 600 * seconds },
}: AccountParts) {
  let link = file.read();
  let known: z.infer<typeof computerAccountSchema> | undefined;
  let waiting: { approveAt: string; expiresAt: string } | undefined;
  const scheduler = createScheduler();
  const open = new Set<() => void>();

  function close() {
    void scheduler.stop();
    for (const stop of open) stop();
    open.clear();
  }

  function forget(gone: Link) {
    if (link !== gone) return;
    link = undefined;
    known = undefined;
    file.remove();
    close();
    onUnlinked();
  }

  function openTunnel(current: Link, port: number) {
    if (link !== current) return;
    const { stop } = tunnels.open(current, port, () => {
      if (!open.delete(stop)) return;
      scheduler.later(pauses.reopen, async () => {
        await confirm();
        openTunnel(current, port);
      });
    });
    open.add(stop);
  }

  async function ask<Value>(question: (cloud: Cloud, secret: string) => Promise<Value>) {
    if (!link) throw new DaemonError("not_linked");
    const current = link;
    try {
      return await question(connectTo(current.origin), current.secret);
    } catch (error) {
      if (!isRefused(error, "not_linked")) throw error;
      forget(current);
      throw new DaemonError("not_linked");
    }
  }

  async function read() {
    known = await ask((cloud, secret) => cloud.account(secret));
    return known;
  }

  const confirm = () =>
    read().then(
      () => {},
      () => {},
    );

  function keepConfirming(current: Link) {
    scheduler.later(pauses.confirm, async () => {
      await confirm();
      if (link === current) keepConfirming(current);
    });
  }

  async function start(current: Link) {
    const door = await openDoor(current);
    if (link !== current) return door.close();
    open.add(door.close);
    openTunnel(current, door.port);
    keepConfirming(current);
    onLinked();
  }

  function collect(secret: string, expiresAt: string) {
    scheduler.later(pauses.collect, async () => {
      try {
        const answered = await connectTo(origin).collectLink(secret);
        if (answered.status === "linked") {
          const { status: _status, ...given } = answered;
          waiting = undefined;
          link = { ...given, origin };
          file.write(link);
          return await start(link);
        }
      } catch (error) {
        if (isRefused(error, "not_found")) waiting = undefined;
      }
      if (expiresAt < now()) waiting = undefined;
      if (waiting?.expiresAt === expiresAt) collect(secret, expiresAt);
    });
  }

  function state(): AccountLink {
    if (link) return { status: "linked", email: link.email, openAt: `${link.origin}/app/` };
    return waiting ? { status: "waiting", ...waiting } : { status: "off" };
  }

  return {
    current: () => link,
    async state() {
      if (link) await confirm();
      return state();
    },
    async link() {
      if (link) await confirm();
      if (link) throw new DaemonError("already_linked", link.email);
      await tunnels.requireInstalled();
      const { code, secret, expiresAt } = await connectTo(origin).startLink(machine.name);
      waiting = { approveAt: `${origin}/app/link/${code}`, expiresAt };
      collect(secret, expiresAt);
      return state();
    },
    async unlink() {
      waiting = undefined;
      if (!link) return;
      const gone = link;
      forget(gone);
      try {
        await connectTo(gone.origin).unlink(gone.secret);
      } catch (error) {
        if (!isRefused(error, "not_linked")) throw error;
      }
    },
    ask,
    async settings() {
      return (await read()).settings;
    },
    async doorKey() {
      return (known ?? (await read())).doorKey;
    },
    async resume() {
      if (link) await start(link);
    },
    close,
  };
}
