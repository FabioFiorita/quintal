import type { KeptOnDevice } from "@quintal/api/client";

export async function sendOnce<Saved, Made>({
  device,
  send,
  madeElsewhere,
  neverMade,
}: {
  device: KeptOnDevice<Saved>;
  send: (saved: Saved) => Promise<Made>;
  madeElsewhere: (error: unknown) => boolean;
  neverMade: (error: unknown) => boolean;
}): Promise<Made | undefined> {
  const saved = await device.saved();
  if (saved === null) return undefined;
  try {
    const made = await send(saved);
    await device.forget();
    return made;
  } catch (error) {
    const elsewhere = madeElsewhere(error);
    if (elsewhere || neverMade(error)) await device.forget();
    if (elsewhere) return undefined;
    throw error;
  }
}
