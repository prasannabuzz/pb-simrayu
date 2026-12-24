/** How staff write long text: an empty line starts a new paragraph, and a line starting with "## " is a heading. The website and the CMS preview both read it here, so they always agree. */
export interface Section { heading?: string; text: string[] }
export function sections(body: string): Section[] {
  const out: Section[] = [{ text: [] }];
  for (const p of body.split(/\n\s*\n|\n(?=## )|(?<=^## .*)\n/m).map((x) => x.trim()).filter(Boolean)) {
    if (p.startsWith('## ')) out.push({ heading: p.slice(3).trim(), text: [] });
    else out.at(-1)!.text.push(p);
  }
  return out.filter((s) => s.heading || s.text.length);
}

/** The parts of the front page staff can hide and move. The trip sentence and its plans always come first. */
export const HOME_PARTS = { places: 'Departures, and what takes you abroad?', stops: 'More than one stop?', steps: 'Three steps, then you’re online', promises: 'What you can count on', phone: 'Will it work on your phone?', questions: 'Good questions' } as const;
export type HomePart = keyof typeof HOME_PARTS;
/** Reads the saved list. Names it doesn't know are left out. */
export const homeParts = (body: string) => [...new Set(body.split('\n').map((x) => x.trim()))].filter((x): x is HomePart => x in HOME_PARTS);
