import { useQuery } from '@tanstack/react-query';
import type { Device } from '@simrayu/shop';
import * as Phone from 'expo-device';
import { Notice } from '@/components/bits';
import { api } from '@/lib/api';
import { answerFor, findPhone } from './check';

export const useDevices = () => useQuery({ queryKey: ['devices'], queryFn: api.devices, staleTime: 600_000 });
/** What this phone calls itself. Many Android phones give a code such as SM-S921B, which our list does not know yet. */
export const thisPhone = Phone.isDevice ? Phone.modelName : Phone.deviceName;
export const useThisPhone = () => findPhone(useDevices().data ?? [], thisPhone);
export const phoneName = (d: Device) => (thisPhone?.toLowerCase().startsWith(d.model.toLowerCase()) ? thisPhone : d.model);

export function PhoneAnswer({ device, bought = '', name = device.model }: { device: Device; bought?: string; name?: string }) {
  const a = answerFor(device, bought);
  if (a === 'yes') return <Notice tone="good" title={`Yes, the ${name} supports eSIM`}>One more thing: it must not be locked to a carrier. On iPhone, open Settings, General, About. “No SIM restrictions” means you are ready.</Notice>;
  if (a === 'no') return <Notice tone="bad" title={`The ${name} has no eSIM`}>A plan will not work on this phone. You can still buy one for a different phone.</Notice>;
  return <Notice tone="warn" title={`We can’t confirm the ${name}`}>{`${device.note ?? 'It depends on where it was sold.'} Dial *#06# on the phone. If you see an EID number, it has eSIM.`}</Notice>;
}
export const UnknownPhone = () => <Notice tone="warn" title="This phone is not on our list yet">Dial *#06# to check. An EID number means your phone has eSIM.</Notice>;
