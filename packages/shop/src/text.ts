/** How staff write long text: an empty line starts a new paragraph, and a line starting with "## " is a heading. The website, the app and the CMS preview all read it here, so they always agree. */
export interface Section { heading?: string; text: string[] }
export function sections(body: string): Section[] {
  const out: Section[] = [{ text: [] }];
  for (const p of body.split(/\n\s*\n|\n(?=## )|(?<=^## .*)\n/m).map((x) => x.trim()).filter(Boolean)) {
    if (p.startsWith('## ')) out.push({ heading: p.slice(3).trim(), text: [] });
    else out.at(-1)!.text.push(p);
  }
  return out.filter((s) => s.heading || s.text.length);
}
