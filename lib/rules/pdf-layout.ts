/** Turns positioned PDF text into reading order, including two-column pages (cases F3, F4). */

export type TextItem = { text: string; x: number; y: number; width: number };

const SAME_LINE = 3;

function toLines(items: TextItem[]): string[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: TextItem[][] = [];
  for (const item of sorted) {
    const line = lines.at(-1);
    if (line && Math.abs(line[0]!.y - item.y) <= SAME_LINE) line.push(item);
    else lines.push([item]);
  }
  return lines.map((line) =>
    line
      .sort((a, b) => a.x - b.x)
      .reduce((out, item, i) => {
        const previous = line[i - 1];
        const gap = previous ? item.x - (previous.x + previous.width) : 0;
        return out + (gap > 1 && !out.endsWith(" ") && !item.text.startsWith(" ") ? " " : "") + item.text;
      }, "")
      .trim(),
  );
}

/** An x position that almost nothing crosses, with a good share of text on each side. */
function columnSplit(items: TextItem[], pageWidth: number): number | null {
  if (items.length < 20) return null;
  for (let x = pageWidth * 0.3; x <= pageWidth * 0.7; x += pageWidth * 0.02) {
    const crossing = items.filter((i) => i.x < x && i.x + i.width > x).length;
    const left = items.filter((i) => i.x + i.width <= x).length;
    const right = items.filter((i) => i.x >= x).length;
    if (crossing > items.length * 0.02 || Math.min(left, right) < items.length * 0.25) continue;

    // Right-aligned dates also sit apart; a real column has lines of its own.
    const leftRows = new Set(items.filter((i) => i.x + i.width <= x).map((i) => Math.round(i.y / SAME_LINE)));
    const rightItems = items.filter((i) => i.x >= x);
    const alone = rightItems.filter((i) => !leftRows.has(Math.round(i.y / SAME_LINE))).length;
    if (alone > rightItems.length * 0.4) return x;
  }
  return null;
}

export function layoutPage(items: TextItem[], pageWidth: number): string {
  const real = items.filter((i) => i.text.trim());
  const split = columnSplit(real, pageWidth);
  if (split === null) return toLines(real).join("\n");
  const left = real.filter((i) => i.x < split);
  const right = real.filter((i) => i.x >= split);
  return [...toLines(left), "", ...toLines(right)].join("\n");
}
