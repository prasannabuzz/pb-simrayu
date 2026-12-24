import { loadConfig } from './config.ts';
import { checkGateway } from './payments/check-gateway.ts';
import { connected } from './payments/connected.ts';

// check [khalti|esewa|stripe] [--wait] [--refund]   tries the sandboxes whose settings exist
const config = loadConfig(), [command, ...rest] = process.argv.slice(2), only = rest.find((x) => !x.startsWith('--'));
const list = connected(config).filter((g) => !only || g.code === only);
if (command !== 'check') { console.error('Use: check [khalti|esewa|stripe] [--wait] [--refund]'); process.exit(1); }
if (!list.length) { console.error(only ? `${only} is not set up in apps/api/.env` : 'No payment company is set up. See "Payments" in docs/11-backend.md.'); process.exit(1); }
let problems = 0;
for (const g of list) problems += await checkGateway(g, console.log, config.origins.web, { wait: rest.includes('--wait') || rest.includes('--refund'), refund: rest.includes('--refund') });
console.log(problems ? `\n${problems} problem(s). Compare them with docs/06-payments.md.` : '\nEverything works.');
process.exitCode = problems ? 1 : 0;
