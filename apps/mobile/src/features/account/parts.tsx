import { router } from 'expo-router';
import { UserRound } from 'lucide-react-native';
import { Empty, Link } from '@/components/bits';
import { Button } from '@/components/button';
import { color } from '@/theme';

export const SignInFirst = ({ title, children }: { title: string; children?: string }) => <Empty title={title} icon={<UserRound size={40} color={color.forest} />} action={<><Button big onPress={() => router.push('/sign-in')}>Sign in</Button><Button kind="second" onPress={() => router.push('/sign-up')}>Create an account</Button></>}>{children}</Empty>;
export const FindOrder = () => <Link onPress={() => router.push('/track')}>Bought as a guest? Find an order</Link>;
