import { router } from 'expo-router';
import { UserRound } from 'lucide-react-native';
import { Empty, Link, Notice } from '@/components/bits';
import { Button } from '@/components/button';
import { useKeys } from '@/lib/keys';
import { color } from '@/theme';

export function SignInFirst({ title, children }: { title: string; children?: string }) {
  const ended = useKeys((s) => s.ended);
  return <>{ended && <Notice tone="warn" title="You’ve been signed out">This happens when your password changes, or after a month without opening the app. Sign in to see everything again.</Notice>}<Empty title={title} icon={<UserRound size={40} color={color.forest} />} action={<><Button big onPress={() => router.push('/sign-in')}>Sign in</Button><Button kind="second" onPress={() => router.push('/sign-up')}>Create an account</Button></>}>{children}</Empty></>;
}
export const FindOrder = () => <Link onPress={() => router.push('/track')}>Bought as a guest? Find an order</Link>;
