const kept = new Map<string, string>();

export async function getItemAsync(key: string) {
  return kept.get(key) ?? null;
}

export async function setItemAsync(key: string, value: string) {
  kept.set(key, value);
}

export async function deleteItemAsync(key: string) {
  kept.delete(key);
}
