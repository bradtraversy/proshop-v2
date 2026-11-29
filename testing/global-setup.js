// Runs once before the whole test run: resets the database to a known state
// using the app's own seeder (wipes orders/products/users, re-inserts sample data).
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default async function globalSetup() {
  if (process.env.SKIP_SEED === '1') {
    console.log('\n[global-setup] SKIP_SEED=1 -> database not re-seeded');
    return;
  }
  console.log('\n[global-setup] Re-seeding database...');
  execSync('npm run data:import', {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
  });
}
