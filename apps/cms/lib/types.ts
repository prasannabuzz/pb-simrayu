export type Type = 'blog' | 'page' | 'policy' | 'guide' | 'banner' | 'faq';
export type Status = 'draft' | 'in_review' | 'scheduled' | 'published' | 'unpublished' | 'superseded';
export interface Words { title: string; summary: string; body: string; seoTitle: string; seoText: string; picture: string; link: string }
export interface Row extends Omit<Words, 'body' | 'picture' | 'link'> { id: string; type: Type; slug: string; position: number; version: number; revisionId: string; status: Status; publishAt: string | null; live: boolean; updatedAt: string; author: string }
export interface Revision extends Words { id: string; number: number; status: Status; note: string; author: string; approvedBy: string; publishAt: string | null; publishedAt: string | null; createdAt: string }
/** Newest version first. */
export interface Entry { id: string; type: Type; slug: string; revisions: Revision[] }
export interface Place { id: string; slug: string; name: string; kind: string; iso2: string | null; visible: boolean; note: string; seoTitle: string; seoText: string }
/** `needed`: how many must be published before the homepage shows any. `onHomepage`: the section is switched on there. */
export interface Testimonials { needed: number; shown: number; onHomepage: boolean; items: { id: string; order: string; place: string; text: string; name: string; permission: string; addedBy: string; createdAt: string; publishedBy: string | null; publishedAt: string | null }[] }
/** `testimonial`: null when the customer did not agree to share it, or it was removed. */
export interface FeedbackLine { id: string; rating: number; text: string; createdAt: string; order: string; place: string; testimonial: 'waiting' | 'published' | null }

export const typeName: Record<Type, string> = { blog: 'Blog post', page: 'Page', policy: 'Policy', guide: 'Guide', banner: 'Banner', faq: 'Question' };
export const statusName: Record<Status, string> = { draft: 'Draft', in_review: 'In review', scheduled: 'Scheduled', published: 'Published', unpublished: 'Taken down', superseded: 'Replaced' };
export const statusTone = { draft: 'neutral', in_review: 'info', scheduled: 'warn', published: 'good', unpublished: 'neutral', superseded: 'neutral' } as const;
export const address = (type: Type, slug: string) => ({ blog: `/blog/${slug}`, page: `/${slug}`, policy: `/policies/${slug}`, guide: `/help/${slug}`, banner: '/', faq: '/help' })[type];
/** The homepage has an editor of its own. */
export const editorOf = (r: Pick<Row, 'id' | 'type' | 'slug'>) => (r.type === 'banner' && r.slug === 'home' ? '/homepage' : `/content/${r.id}`);
