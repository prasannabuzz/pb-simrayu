'use client';
import { Buy } from '@/components/buy';
import { PlaceList } from '@/components/shell';
/** On a phone the list is the page. On a computer it is already beside the chat. */
export const Places = () => <><div className="on-dark h-[calc(100svh-var(--bars))] min-h-[520px] lg:hidden"><PlaceList heading="h1" /></div><div className="max-lg:hidden"><Buy /></div></>;
