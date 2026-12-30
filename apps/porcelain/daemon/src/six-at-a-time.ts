export async function sixAtATime<Item>(
  items: readonly Item[],
  work: (item: Item) => Promise<unknown>,
) {
  const left = items.values();
  const one = async () => {
    for (const item of left) await work(item);
  };
  await Promise.all(Array.from({ length: 6 }, one));
}
