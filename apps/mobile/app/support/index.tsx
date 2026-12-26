import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MessageCircle, Search, Smartphone } from 'lucide-react-native';
import { Card, Failed, Menu, Section, Shape } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { fixes } from '@/features/esims/guide';
import { Faqs } from '@/features/help/parts';
import { api } from '@/lib/api';
import { color, space } from '@/theme';

export default function Help() {
  const q = useQuery({ queryKey: ['faqs'], queryFn: api.faqs, staleTime: 600_000 }), icon = { size: 22, color: color.forest };
  return (
    <Screen bar="Help" title="How can we help?">
      <Card tone="panel" style={{ gap: space.m }}><T as="heading">Need a person?</T><T>Tell us what’s happening and we’ll help you fix it.</T><Button icon={<MessageCircle size={20} color={color.white} />} onPress={() => router.push('/support/contact')}>Contact us</Button></Card>
      <Section title="Fix an eSIM"><Faqs items={fixes} /></Section>
      <Section title="Good questions">{q.isError && !q.data ? <Failed what="We couldn’t load the questions" retry={() => void q.refetch()} /> : !q.data ? <Shape count={4} height={60} /> : <Faqs items={q.data} />}</Section>
      <Menu items={[{ icon: <Smartphone {...icon} />, label: 'Check a phone', go: () => router.push('/devices') }, { icon: <Search {...icon} />, label: 'Find an order', go: () => router.push('/track') }]} />
    </Screen>
  );
}
