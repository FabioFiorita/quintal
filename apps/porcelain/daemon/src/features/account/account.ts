import type { AccountLink } from "@porcelain/contracts";
import { DaemonError } from "../../errors.ts";
import { joined } from "../../joined.ts";
import { createScheduler } from "../../scheduler.ts";
import { isRefused, type Clip, type cloudAt } from "./cloud.ts";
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
  pauses = { collect: 2 * seconds, reopen: 30 * seconds, confirm: 600 * seconds },
}: AccountParts) {
  let link = file.read();
  let waiting: { approveAt: string; expiresAt: string } | undefined;
  const scheduler = createScheduler();
  const open = new Set<() => void>();

  function close() {
    scheduler.stop();
    for (const stop of open) stop();
    open.clear();
  }

  function forget(gone: Link) {
    if (link !== gone) return;
    link = undefined;
    file.remove();
    close();
  }

  function openTunnel(current: Link, port: number) {
    if (link !== current) return;
    const { stop } = tunnels.open(current, port, () => {
      if (!open.delete(stop)) return;
      scheduler.later(pauses.reopen, async () => {
        await confirm(current);
        openTunnel(current, port);
      });
    });
    open.add(stop);
  }

  async function ask<Value>(current: Link, question: Promise<Value>) {
    try {
      return await question;
    } catch (error) {
      if (isRefused(error, "not_linked")) forget(current);
      throw error;
    }
  }

  const confirm = (current: Link) =>
    ask(current, connectTo(current.origin).account(current.secret)).then(
      () => {},
      () => {},
    );

  function keepConfirming(current: Link) {
    scheduler.later(pauses.confirm, async () => {
      await confirm(current);
      if (link === current) keepConfirming(current);
    });
  }

  async function start(current: Link) {
    const door = await openDoor(current);
    if (link !== current) return door.close();
    open.add(door.close);
    openTunnel(current, door.port);
    keepConfirming(current);
    void confirm(current);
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
    if (link) return { status: "linked", email: link.email, openAt: link.origin };
    return waiting ? { status: "waiting", ...waiting } : { status: "off" };
  }

  async function askVisit(current: Link, visitId: string) {
    try {
      await ask(current, connectTo(current.origin).checkVisit(current.secret, visitId));
      return true;
    } catch (error) {
      if (isRefused(error, "not_found") || isRefused(error, "not_linked")) return false;
      throw error;
    }
  }

  return {
    current: () => link,
    async state() {
      if (link) await confirm(link);
      return state();
    },
    async link() {
      if (link) await confirm(link);
      if (link) throw new DaemonError("already_linked", link.email);
      await tunnels.requireInstalled();
      const { code, secret, expiresAt } = await connectTo(origin).startLink(machine.name);
      waiting = { approveAt: `${origin}/link/${code}`, expiresAt };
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
    async enter(code: string) {
      if (!link) throw new DaemonError("not_connected");
      const current = link;
      try {
        return await ask(current, connectTo(current.origin).enter(current.secret, code));
      } catch (error) {
        if (error instanceof DaemonError) throw error;
        throw new DaemonError("not_connected");
      }
    },
    async isVisitOpen(visitId: string) {
      if (!link) return false;
      const current = link;
      return joined(current, visitId, () => askVisit(current, visitId));
    },
    async keepClip(clip: Clip) {
      if (!link) throw new DaemonError("not_connected");
      await ask(link, connectTo(link.origin).keepClip(link.secret, clip));
    },
    async resume() {
      if (link) await start(link);
    },
    close,
  };
}
