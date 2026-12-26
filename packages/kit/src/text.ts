export { sections, type Section } from '@simrayu/shop/text';

/** The parts of the front page staff can hide and move. The trip sentence and its plans always come first. */
export const HOME_PARTS = { places: 'Departures, and what takes you abroad?', stops: 'More than one stop?', steps: 'Three steps, then you’re online', promises: 'What you can count on', phone: 'Will it work on your phone?', reviews: 'What travellers say', questions: 'Good questions' } as const;
export type HomePart = keyof typeof HOME_PARTS;
/** Reads the saved list. Names it doesn't know are left out. */
export const homeParts = (body: string) => [...new Set(body.split('\n').map((x) => x.trim()))].filter((x): x is HomePart => x in HOME_PARTS);
