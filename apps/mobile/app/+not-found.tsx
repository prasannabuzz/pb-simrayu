import { router } from 'expo-router';
import { Empty } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
export default function NotFound() { return <Screen bar="SIMrayu"><Empty title="We can’t find that page" action={<Button onPress={() => router.replace('/')}>Go home</Button>}>The link may be old, or belong to a newer version of the app.</Empty></Screen>; }
