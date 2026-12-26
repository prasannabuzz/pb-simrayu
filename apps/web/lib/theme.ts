import chosen from '../theme.json';

/** Page colour of each theme, for the browser's own bars. The same as --color-mist in app/themes.css. */
const pages = { j: '#eef8f2', k: '#faf6f0', l: '#f8f7fc', m: '#f4f8fa', n: '#fafaf8', o: '#eef8f2', p: '#fafaf8', q: '#fcfbf8', r: '#fafbfb' };
export const theme = (chosen.theme in pages ? chosen.theme : 'j') as keyof typeof pages;
export const pageColour = pages[theme];
