'use client';
import { PageHead } from '@simrayu/kit/portal';
import { OrderTable } from '@/components/order-table';
import { useOps } from '@/lib/store';
export default function Orders() { return <><PageHead title="Orders">Search, filter and export every order.</PageHead><OrderTable rows={useOps().orders} /></>; }
