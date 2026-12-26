import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Card, Notice, Section } from '@/components/bits';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { SwitchRow } from '@/components/switch-row';
import { T } from '@/components/text';
import { SignInFirst } from '@/features/account/parts';
import { useCustomer, useSession } from '@/features/account/queries';
import { space } from '@/theme';

export default function Security() {
  const me = useCustomer(), { signOut } = useSession(), [face, setFace] = useState(false), [open, setOpen] = useState(false);
  if (!me) return <Screen bar="Security"><SignInFirst title="Sign in first" /></Screen>;
  return (
    <Screen bar="Security" title="Security">
      <Card><SwitchRow label="Unlock with face or finger" note="Sample for now. It will ask before showing your eSIMs." on={face} set={setFace} /></Card>
      <Button kind="second" onPress={() => router.push('/forgot')}>Change your password</Button>
      <Section title="Delete your account"><T>This removes your name, email and phone number. We keep only the order records the law asks for. eSIMs on your phone keep working, but you can’t see them here any more.</T><Button kind="danger" onPress={() => setOpen(true)}>Delete my account</Button></Section>
      <Sheet open={open} title="Delete your account?" onClose={() => setOpen(false)}><Notice tone="bad" title="This can’t be undone">Codes for eSIMs you haven’t installed yet will be lost.</Notice><View style={{ gap: space.s }}><Button big kind="danger" onPress={() => { setOpen(false); signOut(); if (router.canDismiss()) router.dismissAll(); }}>Delete it (sample)</Button><Button kind="quiet" onPress={() => setOpen(false)}>Keep my account</Button></View></Sheet>
    </Screen>
  );
}
