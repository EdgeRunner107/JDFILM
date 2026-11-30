export const CARD_TITLE_SIZE = 15;
export const CARD_TITLE_LIMIT = 20;
const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });
/** Display only: never use this result to update Film.title or stored JSON. */
export function cardTitle(title: string): string {
  const characters = Array.from(segmenter.segment(title), part => part.segment);
  return characters.length > CARD_TITLE_LIMIT ? characters.slice(0, CARD_TITLE_LIMIT).join('') + '...' : title;
}
