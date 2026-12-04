import { durableListRooms, type ListRoom } from "./room.ts";

export { ListRoom } from "./room.ts";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const rooms = durableListRooms(env.LIST_ROOMS, (work) => ctx.waitUntil(work));
    const listId = url.searchParams.get("list") ?? "";
    const accountIds = url.searchParams.getAll("account");
    if (url.pathname === "/connect") {
      return rooms.connect({ listId, accountId: accountIds[0] ?? "" }, request);
    }
    if (url.pathname === "/changed") rooms.changed(listId);
    if (url.pathname === "/removed") rooms.removed(listId, accountIds);
    return new Response(null, { status: 204 });
  },
} satisfies ExportedHandler<{ LIST_ROOMS: DurableObjectNamespace<ListRoom> }>;
