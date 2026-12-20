import { expect } from "vitest";
import { rejectsWith, testLimits, type ClientTest } from "./client-testing.ts";

export function tagTests(test: ClientTest) {
  test("keeps a list's tags by name, unique ignoring case", async ({ client, listOf }) => {
    const list = await listOf("simple");
    const home = await client.createTag(list.id, { id: client.newId(), name: " Home " });
    expect(home).toEqual({ id: expect.any(String), name: "Home" });
    expect(await client.createTag(list.id, { id: home.id, name: "Home" })).toEqual(home);
    await rejectsWith(
      client.createTag(list.id, { id: client.newId(), name: "home" }),
      409,
      "tag_name_taken",
    );
    const errands = await client.createTag(list.id, { id: client.newId(), name: "errands" });
    expect((await client.getList(list.id)).tags.map((tag) => tag.name)).toEqual([
      "errands",
      "Home",
    ]);
    await rejectsWith(
      client.renameTag(list.id, errands.id, { name: "HOME" }),
      409,
      "tag_name_taken",
    );
    expect(await client.renameTag(list.id, errands.id, { name: "Errands" })).toEqual({
      ...errands,
      name: "Errands",
    });
    const other = await listOf("simple");
    await rejectsWith(client.deleteTag(other.id, home.id), 404, "tag_not_found");
  });

  test("tags items in the editor or in bulk, and deleting a tag untags its items", async ({
    client,
    listOf,
  }) => {
    const list = await listOf("simple");
    const other = await listOf("simple");
    const home = await client.createTag(list.id, { id: client.newId(), name: "Home" });
    const foreign = await client.createTag(other.id, { id: client.newId(), name: "Away" });
    const a = await client.createItem(list.id, { id: client.newId(), name: "A", tagId: home.id });
    const b = await client.createItem(list.id, { id: client.newId(), name: "B" });
    const c = await client.createItem(list.id, { id: client.newId(), name: "C" });
    expect(a.tagId).toBe(home.id);
    await rejectsWith(
      client.updateItem(list.id, b.id, { tagId: foreign.id, version: b.version }),
      404,
      "tag_not_found",
    );
    const tagged = await client.updateItem(list.id, b.id, { tagId: home.id, version: b.version });
    expect(tagged).toMatchObject({ tagId: home.id, version: 2 });
    const bulk = await client.bulkItems(list.id, {
      action: "tag",
      itemIds: [c.id],
      tagId: home.id,
    });
    expect(bulk.items.map((item) => item.tagId)).toEqual([home.id, home.id, home.id]);
    await client.bulkItems(list.id, { action: "tag", itemIds: [a.id], tagId: null });
    await client.deleteTag(list.id, home.id);
    const detail = await client.getList(list.id);
    expect(detail.tags).toEqual([]);
    expect(detail.items.map((item) => item.tagId)).toEqual([null, null, null]);
  });

  test("stops at the tag limit for a list", async ({ client, listOf }) => {
    const list = await listOf("simple");
    const tagLimit = testLimits.tagsPerList;
    for (let index = 0; index < tagLimit; index++) {
      await client.createTag(list.id, { id: client.newId(), name: `Tag ${index}` });
    }
    await rejectsWith(
      client.createTag(list.id, { id: client.newId(), name: "One more" }),
      409,
      "tag_limit_reached",
    );
  });

  test("a copied list has its own tags, set on the same items", async ({ client, listOf }) => {
    const list = await listOf("simple");
    const home = await client.createTag(list.id, { id: client.newId(), name: "Home" });
    await client.createItem(list.id, { id: client.newId(), name: "A", tagId: home.id });
    await client.createItem(list.id, { id: client.newId(), name: "B" });
    const copy = await client.duplicateList(list.id, { id: client.newId(), name: "Copy" });
    const copied = await client.getList(copy.id);
    expect(copied.tags).toEqual([{ id: expect.any(String), name: "Home" }]);
    expect(copied.tags[0]?.id).not.toBe(home.id);
    expect(copied.items.map((item) => item.tagId)).toEqual([copied.tags[0]?.id, null]);
  });
}
