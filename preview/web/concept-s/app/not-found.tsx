import { ButtonLink, Empty } from '@/components/kit';
import { Page } from '@/components/chrome';
export default function NotFound() { return <Page narrow><Empty page title="No signal on this page" action={<ButtonLink href="/destinations">See destinations</ButtonLink>}>The link may be old or mistyped.</Empty></Page>; }
