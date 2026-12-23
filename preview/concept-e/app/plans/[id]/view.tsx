'use client';
import { planById } from '@simrayu/mock-data';
import { Buy } from '@/components/buy';
export const PlanView = ({ id }: { id: string }) => <Buy slug={planById(id)!.destination} planId={id} />;
