import * as Clipboard from 'expo-clipboard';
import * as Network from 'expo-network';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Copy, QrCode, Wifi, WifiOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Bars } from '@/components/bars';
import { Card, Empty, Failed, Notice, Shape } from '@/components/bits';
import { Button, IconButton } from '@/components/button';
import { Select } from '@/components/field';
import { Screen, goBack } from '@/components/screen';
import { T } from '@/components/text';
import { answerFor } from '@/features/device/check';
import { phoneName, useThisPhone } from '@/features/device/parts';
import { byHand, byScreen, fixes, landing, phoneNames, type Phone } from '@/features/esims/guide';
import { openEsim, useMark } from '@/features/esims/parts';
import { findEsim, useCodes, useEsims, useSaid, type EsimView } from '@/features/esims/queries';
import { canInstall } from '@/features/esims/status';
import { isTest } from '@/features/orders/queries';
import { Unlock } from '@/features/orders/unlock';
import { ApiError } from '@/lib/api';
import { Faqs, Numbered } from '@/features/help/parts';
import { done, tap } from '@/lib/phone';
import { color, corner, shared, space } from '@/theme';

const STEPS = ['Your phone', 'Wi-Fi', 'When', 'Install', 'Check', 'When you land'] as const, INSTALL = 3, CHECK = 4, LAND = 5;
export default function Install() {
  const { id, at } = useLocalSearchParams<{ id: string; at?: string }>(), q = useEsims(), e = findEsim(q.list, id), begun = useRef(false);
  if (!e) return <Screen close bar="Install">{q.isError ? <Failed what="We couldn’t load this eSIM" retry={q.refetch} /> : q.data ? <Empty title="We can’t open that eSIM here" action={<Button onPress={goBack}>Go back</Button>} /> : <Shape height={300} />}</Screen>;
  if (at !== 'land' && e.state === 'locked') return <Screen close bar="Install"><Unlock order={e.order} why="You bought this as a guest more than a day ago, so we check before showing how to install it." /></Screen>;
  // Once the steps are open they stay open: a new answer from the supplier must not close them halfway.
  if (at !== 'land' && e.state === 'checking') return <Screen close bar="Install"><Shape height={300} /></Screen>;
  if (at !== 'land' && !begun.current && !canInstall(e.state)) return <Screen close bar="Install"><Empty title={e.state === 'preparing' ? 'Your eSIM isn’t ready yet' : 'This eSIM can’t be installed now'} action={<Button onPress={goBack}>Go back</Button>}>{e.state === 'preparing' ? 'We’ll tell you as soon as it arrives.' : 'It is already in use, or it has ended.'}</Empty></Screen>;
  begun.current = true;
  return <Steps e={e} from={at === 'land' ? LAND : 0} />;
}
/** One question on each screen. The phone cannot tell us whether an eSIM was installed, so we ask. */
function Steps({ e, from }: { e: EsimView; from: number }) {
  const [step, setStep] = useState(from), [phone, setPhone] = useState<Phone>(Platform.OS === 'ios' ? 'iphone' : 'android'), [stuck, setStuck] = useState(false), d = useMark(e), say = useSaid((s) => s.say);
  const alone = from === LAND, next = () => { tap(); setStep(step + 1); }, back = () => (alone || step === 0 ? goBack() : stuck ? setStuck(false) : setStep(step - 1));
  const finish = () => { if (alone) goBack(); else { if (router.canDismiss()) router.dismissAll(); router.replace('/esims'); openEsim(e.ref); } };
  const foot = step < INSTALL ? <Button big onPress={next}>Continue</Button> : step === INSTALL ? <Button big onPress={next}>I’ve done this</Button> : step === CHECK && !stuck ? <><Button big onPress={() => { say(e.ref, true); done(); setStep(LAND); }}>Yes, it’s installed</Button><Button kind="second" onPress={() => { say(e.ref, false); setStuck(true); }}>No, I need help</Button></> : step === CHECK ? <><Button big onPress={() => { setStuck(false); setStep(INSTALL); }}>Try installing again</Button><Button kind="second" onPress={() => router.push({ pathname: '/support/contact', params: { order: e.order } })}>Contact us</Button></> : <Button big onPress={finish}>{alone ? 'Close' : 'Finish'}</Button>;
  return (
    <Screen close={step === 0 || alone} onBack={back} bar={alone ? d.name : `Install: ${d.name}`} foot={foot}>
      {!alone && <View style={[shared.row, { gap: space.l }]}><View style={{ width: 120 }}><Bars on={step + 1} of={STEPS.length} height={30} label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`} /></View><T as="small">Step {step + 1} of {STEPS.length}</T></View>}
      {step === 0 ? <YourPhone phone={phone} set={setPhone} /> : step === 1 ? <OnWifi /> : step === 2 ? <When e={e} /> : step === INSTALL ? <Codes e={e} phone={phone} /> : step === CHECK ? (stuck ? <><T as="display">Let’s fix it</T><Faqs items={fixes.slice(0, 3)} /></> : <><T as="display">Did it install?</T><T>Look in your SIM settings. You should see a new line, even if it says “Activating” or “No service”.</T><Notice title="We can’t see this ourselves">Phones don’t tell apps whether an eSIM was added, so we go by your answer.</Notice></>) :
        <><T as="display">When you land in {d.name}</T><T color={color.quiet}>Leave data roaming off until you arrive. Then:</T><Card><Numbered steps={landing(phone)} /></Card><Select label="Your phone" value={phone} options={choices} onChange={setPhone} /><T as="title">Still no internet?</T><Faqs items={fixes.slice(3)} /><Notice title="Don’t delete the eSIM">Most can be installed only once. Keep it until your trip is over.</Notice></>}
    </Screen>
  );
}
const choices = (Object.keys(phoneNames) as Phone[]).filter((p) => (Platform.OS === 'ios' ? true : p !== 'iphone')).map((value) => ({ value, label: phoneNames[value] }));
function YourPhone({ phone, set }: { phone: Phone; set: (p: Phone) => void }) {
  const mine = useThisPhone(), a = mine && answerFor(mine, '');
  return <><T as="display">Is this the phone you’ll travel with?</T>{a === 'yes' ? <Notice tone="good" title={`${phoneName(mine!)} supports eSIM`}>It must not be locked to a carrier.</Notice> : a === 'no' ? <Notice tone="bad" title={`${phoneName(mine!)} has no eSIM`}>Install it on another phone instead. You can show the code on this one.</Notice> : <Notice tone="warn" title="We can’t confirm this phone">Dial *#06#. If you see an EID number, it has eSIM.</Notice>}<Select label="Phone you’re installing on" value={phone} options={choices} onChange={set} /></>;
}
function OnWifi() {
  const net = Network.useNetworkState(), wifi = net.type === Network.NetworkStateType.WIFI || net.type === Network.NetworkStateType.ETHERNET;
  return <><T as="display">Connect to Wi-Fi</T><T>The phone needs the internet to add an eSIM. Home Wi-Fi is the easiest.</T><Card style={[shared.row, { gap: space.l }]}>{wifi ? <Wifi size={32} color={color.forest} /> : <WifiOff size={32} color={color.warning} />}<View style={shared.fill}><T as="heading">{net.type === undefined ? 'Checking your connection' : wifi ? 'You’re on Wi-Fi' : net.isConnected ? 'You’re using mobile data' : 'You’re not connected'}</T><T color={color.quiet}>{wifi ? 'Stay close to it until the eSIM is added.' : 'You can go on, but it may stop halfway.'}</T></View></Card></>;
}
function When({ e }: { e: EsimView }) {
  const a = e.package.activation;
  return <><T as="display">{a === 'first-use' ? 'Now is a good time' : 'Wait until just before you travel'}</T><T>{a === 'first-use' ? 'This plan’s days start when you connect abroad, so you can install it now.' : a === 'installation' ? 'This plan’s days start as soon as you install it.' : 'We haven’t confirmed when this plan’s days start, so install it just before you travel.'}</T>{a !== 'first-use' && <Button kind="second" onPress={goBack}>I’ll do it later</Button>}</>;
}
/** The codes are asked for here and nowhere else, and are gone when this screen closes. They never reach storage, logs or analytics. */
function Codes({ e, phone }: { e: EsimView; phone: Phone }) {
  const q = useCodes(e.order, e.ref), [way, setWay] = useState<'this' | 'hand' | 'screen'>('this'), [told, setTold] = useState<'test' | 'closed' | null>(null), [away, setAway] = useState(false), i = q.data?.installation;
  // Hides the code in the app switcher, where a picture of the screen is kept.
  useEffect(() => { const s = AppState.addEventListener('change', (x) => setAway(x !== 'active')); return () => s.remove(); }, []);
  if (q.error instanceof ApiError && q.error.code === 'code_required') return <Unlock order={e.order} why="Before we show how to install it, we check that it’s you." />;
  if (q.isError) return <Failed what="We couldn’t get your install details" retry={() => void q.refetch()} />;
  if (!q.data) return <Shape height={320} />;
  if (!i?.activationCode) return <Empty title="The install details aren’t here yet">We’ll email you when they arrive.</Empty>;
  const [, address = '', code = ''] = i.activationCode.split('$'), link = phone === 'iphone' ? i.iosUrl : i.androidUrl, test = isTest(e);
  const open = async () => { tap(); if (test || !link?.startsWith('https://')) { setTold(test ? 'test' : 'closed'); return; } try { await Linking.openURL(link); } catch { setTold('closed'); } };
  return <>
    <T as="display">Install it</T>
    {test && <Notice tone="warn" title="Test eSIM">It will not install anything.</Notice>}
    {way === 'this' && <Card style={{ gap: space.m }}>{link ? <><T>Your phone opens its own eSIM screen. Follow it to the end, then come back here.</T><Button big onPress={() => void open()}>Install on this phone</Button>{told === 'test' && <Notice title="Your phone’s eSIM screen opens here">This is a test eSIM, so we stop at this point. Continue when you’re ready.</Notice>}{told === 'closed' && <Notice tone="warn" title="Your phone didn’t open its eSIM screen">Enter the details by hand instead. It takes about two minutes.</Notice>}</> : <T>This eSIM has no direct link. Enter it by hand, or use another screen.</T>}</Card>}
    {way === 'hand' && <><Card style={{ gap: space.l }}><Numbered steps={byHand(phone)} /></Card><Card>{away ? <T>Hidden</T> : <><CopyRow name="Server address" value={i.smdpAddress ?? address} /><CopyRow name="Activation code" value={code || i.activationCode} />{i.confirmationCode ? <CopyRow name="Confirmation code" value={i.confirmationCode} /> : <T as="small" style={{ paddingTop: space.m }}>Confirmation code: not needed</T>}</>}</Card></>}
    {way === 'screen' && <><Card style={{ alignItems: 'center', gap: space.m }}><View accessible accessibilityRole="image" accessibilityLabel={test ? 'Test QR code, not a real eSIM' : 'QR code for your eSIM'} style={{ backgroundColor: color.white, padding: space.m, borderRadius: corner.input }}>{away ? <View style={{ width: 220, height: 220, backgroundColor: color.mint }} /> : <QRCode value={i.activationCode} size={220} color={color.pine} />}</View>{test && <T as="label" color={color.warning}>Test. It will not install.</T>}<T center color={color.quiet}>A phone can’t scan its own screen. Scan this with the phone you’re installing on.</T></Card><Card><Numbered steps={byScreen(phone).slice(1)} /></Card></>}
    <View style={{ gap: space.s }}>{way !== 'this' && <Button kind="quiet" onPress={() => setWay('this')}>Install on this phone</Button>}{way !== 'hand' && <Button kind="second" onPress={() => setWay('hand')}>Enter it by hand</Button>}{way !== 'screen' && <Button kind="second" icon={<QrCode size={20} color={color.pine} />} onPress={() => setWay('screen')}>Install on another phone</Button>}</View>
  </>;
}
const MINUTE = 60_000;
function CopyRow({ name, value }: { name: string; value: string }) {
  const [copied, setCopied] = useState(false);
  // Clears the clipboard after a minute, unless something else was copied since. The timer outlives this screen on purpose.
  const copy = async () => { await Clipboard.setStringAsync(value); tap(); setCopied(true); setTimeout(() => { void Clipboard.getStringAsync().then((now) => (now === value ? Clipboard.setStringAsync('') : undefined)).catch(() => {}); }, MINUTE); };
  return <View style={[shared.row, { gap: space.s, paddingVertical: space.s }]}><View style={shared.fill}><T as="small">{name}</T><T as="label" selectable>{value}</T></View><IconButton name={copied ? `${name} copied` : `Copy ${name.toLowerCase()}`} onPress={() => void copy()}>{copied ? <Check size={22} color={color.forest} /> : <Copy size={22} color={color.forest} />}</IconButton></View>;
}
