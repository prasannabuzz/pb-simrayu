/** Loose shapes behind the page, down both edges so they never sit under text. Short pages cut off the lower ones. */
const shapes = [
  'top-[130px] left-[80%] h-32 w-16 -rotate-50 rounded-t-full bg-shape-a', 'top-[250px] -left-14 size-20 xl:-left-8 rotate-45 bg-shape', 'top-[380px] -right-6 size-28 rounded-full bg-shape-c', 'top-[640px] -left-2 h-32 w-14 -rotate-12 rounded-tl-full bg-shape',
  'top-[1010px] right-1 h-32 w-16 rotate-30 rounded-b-full bg-shape', 'top-[1340px] -left-6 size-20 rotate-45 bg-shape-a', 'top-[1760px] -right-8 size-28 rounded-full bg-shape-b', 'top-[2130px] -left-3 h-32 w-16 rotate-20 rounded-t-full bg-shape',
  'top-[2960px] -right-7 size-20 rotate-45 bg-shape', 'top-[3160px] -left-8 size-28 rounded-full bg-shape-a', 'top-[3560px] right-0 h-32 w-14 rotate-12 rounded-tr-full bg-shape-b', 'top-[3900px] -left-6 size-20 rotate-45 bg-shape',
];
export const Shapes = () => <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden max-md:hidden">{shapes.map((s) => <span key={s} className={`absolute ${s}`} />)}</div>;
