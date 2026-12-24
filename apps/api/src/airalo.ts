import { loadConfig } from './config.ts';
import { AiraloSupplier } from './suppliers/airalo.adapter.ts';
import { checkAiralo } from './suppliers/check-airalo.ts';

// Two commands for whoever holds the credentials:
//   check [--refund]     tries everything against the sandbox
//   webhooks <address>   tells Airalo where to send its news (production only: the sandbox sends none)
const { airalo } = loadConfig(), [command, ...rest] = process.argv.slice(2);
if (!airalo) { console.error('Airalo is not set up. Put AIRALO_CLIENT_ID, AIRALO_CLIENT_SECRET and AIRALO_ENVIRONMENT in apps/api/.env'); process.exit(1); }
let known: string | null = null;
const supplier = new AiraloSupplier(airalo, { get: async () => known, set: async (t) => { known = t; } });

if (command === 'check') {
  const problems = await checkAiralo(supplier, console.log, { refund: rest.includes('--refund') });
  console.log(problems ? `\n${problems} problem(s). Compare them with docs/05-suppliers-and-airalo.md.` : '\nEverything works.');
  process.exitCode = problems ? 1 : 0;
} else if (command === 'webhooks' && /^https:\/\/\S+\/v1\/webhooks\/suppliers\/airalo$/.test(rest[0] ?? '')) {
  await supplier.subscribe(rest[0]!);
  console.log('Airalo will send low-data and low-credit news to that address.');
} else { console.error('Use: check [--refund], or webhooks https://<api address>/v1/webhooks/suppliers/airalo'); process.exitCode = 1; }
