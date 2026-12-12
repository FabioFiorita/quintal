export const mostBubbles = 60;

const largestShortPack = 25;
const half = 5;

export interface Boxes {
  readonly box: number;
  readonly open: number;
  readonly extraBoxes: number;
}

export function boxesOf(stock: number, boxSize: number | null): Boxes {
  const left = Math.max(stock, 0);
  const box = boxSize ?? left;
  const extraBoxes = box > 0 && left > box ? Math.ceil(left / box) - 1 : 0;
  return { box, open: Math.round((left - extraBoxes * box) * 1000) / 1000, extraBoxes };
}

export function blisterRows(bubbles: number): number[][] {
  const width = bubbles <= largestShortPack ? half : half * 2;
  const rows: number[][] = [];
  for (let start = 0; start < bubbles; start += width) {
    const inRow = Math.min(width, bubbles - start);
    rows.push(inRow > half ? [half, inRow - half] : [inRow]);
  }
  return rows;
}
