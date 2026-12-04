export async function setStringAsync(text: string) {
  await navigator.clipboard.writeText(text);
  return true;
}
