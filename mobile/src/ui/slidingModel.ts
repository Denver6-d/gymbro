/**
 * Sliding highlight (filter chips, segmented controls). Pure, tested in Node.
 *
 * Item boxes come from onLayout: `x` is the PHYSICAL distance from the left edge of the row,
 * in both languages (an RTL row simply lays the first item out on the right). The highlight is
 * drawn in an LTR layer from those same numbers, so it sits exactly under the chosen item in
 * RTL and LTR alike.
 */
export type ItemBox = { x: number; width: number };

/** The box to slide to, or null when nothing is selected or it has not been laid out yet. */
export function highlightBox(layouts: Readonly<Record<string, ItemBox | undefined>>, selected: string | null): ItemBox | null {
  if (selected === null) return null;
  const b = layouts[selected];
  return b && b.width > 0 ? b : null;
}

/** Highlight motion: quick slide, well under 0.5 s. */
export const SLIDE_MS = 220;
