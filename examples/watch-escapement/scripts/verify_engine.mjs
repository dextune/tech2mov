/**
 * Local project headless verification wrapper -> delegates to workspace shared scripts/verify_project.mjs
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(__dirname, '..');
const cliPath = path.resolve(projectDir, '../../scripts/verify_project.mjs');

const res = spawnSync(process.execPath, [cliPath, '--project', projectDir, ...process.argv.slice(2)], {
  stdio: 'inherit',
});
process.exit(res.status ?? 1);
