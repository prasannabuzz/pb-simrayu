import { sections } from '@simrayu/kit/text';
/** Text written in the CMS: paragraphs, with a heading over each part that has one. */
export const Article = ({ body, className }: { body: string; className?: string }) => <div className={className}>{sections(body).map((s, i) => <section key={i} className="mt-7 space-y-5 text-lg leading-relaxed first:mt-0">{s.heading && <h2 className="mb-2! text-2xl leading-tight">{s.heading}</h2>}{s.text.map((p, j) => <p key={j} className="whitespace-pre-line">{p}</p>)}</section>)}</div>;
