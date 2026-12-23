import { z } from 'zod';

export interface RateSource { readonly name: string; fetch(): Promise<string> }

export class FixedRate implements RateSource {
  readonly name = 'fixed';
  async fetch() { return '148.10'; }
}

const response = z.object({ data: z.object({ payload: z.array(z.object({ date: z.string(), rates: z.array(z.object({ currency: z.object({ iso3: z.string(), unit: z.coerce.number() }), sell: z.coerce.string() })) })) }) });

/** The newest published USD selling rate. We buy dollars to pay the supplier, so the selling rate is the one we face. */
export function readNrb(body: unknown): string {
  const days = response.parse(body).data.payload.toSorted((a, b) => b.date.localeCompare(a.date));
  const usd = days[0]?.rates.find((r) => r.currency.iso3 === 'USD');
  if (!usd || usd.currency.unit !== 1 || !(Number(usd.sell) > 0)) throw new Error('Nepal Rastra Bank did not publish a usable USD rate');
  return usd.sell;
}

export class NepalRastraBank implements RateSource {
  readonly name = 'nrb';
  async fetch() {
    const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
    const r = await fetch(`https://www.nrb.org.np/api/forex/v1/rates?page=1&per_page=10&from=${day(6)}&to=${day(0)}`, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`Nepal Rastra Bank answered ${r.status}`);
    return readNrb(await r.json());
  }
}
