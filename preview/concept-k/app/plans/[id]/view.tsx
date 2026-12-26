'use client';
import { planById } from '@simrayu/mock-data';
import { PlaceView } from '@/components/place';
export const PlanView = ({ id }: { id: string }) => <PlaceView slug={planById(id)!.destination} planId={id} />;
