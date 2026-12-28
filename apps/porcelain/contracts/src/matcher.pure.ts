export function matcher(search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return (text: string) => {
    const lower = text.toLowerCase();
    return words.every((word) => lower.includes(word));
  };
}
