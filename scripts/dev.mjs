// Starts all three apps. Open http://localhost:5173 (customer), /staff/ and /admin/ on the same address,
// so they share one demo database and an order placed in one shows up in the others.
import { spawn } from 'node:child_process';

const apps = [['customer', 5173], ['staff', 5174], ['admin', 5175]];
const kids = apps.map(([name]) => {
  const p = spawn('npm', ['run', 'dev', '-w', `apps/${name}`], { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const tag = `[${name}]`.padEnd(11);
  const out = d => String(d).split('\n').filter(l => l.trim() && !l.includes('Network')).forEach(l => console.log(tag, l));
  p.stdout.on('data', out); p.stderr.on('data', out);
  return p;
});
setTimeout(() => {
  console.log('\n  FoodHub is running:');
  console.log('  Customer app   http://localhost:5173/');
  console.log('  Staff app      http://localhost:5173/staff/');
  console.log('  Admin portal   http://localhost:5173/admin/\n');
}, 2500);
const stop = () => { kids.forEach(k => k.kill()); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
