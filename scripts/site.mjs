// Puts the three built apps into one folder for a single deployment:
//   site/          customer app
//   site/staff/    staff app
//   site/admin/    admin portal
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';

const out = 'site';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const [app, to] of [['customer', out], ['staff', `${out}/staff`], ['admin', `${out}/admin`]]) {
  const from = `apps/${app}/dist`;
  if (!existsSync(from)) { console.error(`Missing ${from}. Run npm run build first.`); process.exit(1); }
  cpSync(from, to, { recursive: true });
}
rmSync(`${out}/_headers`, { force: true });
rmSync(`${out}/staff/_headers`, { force: true });
rmSync(`${out}/admin/_headers`, { force: true });
console.log('Site ready in ./site (customer at /, staff at /staff/, admin at /admin/)');
