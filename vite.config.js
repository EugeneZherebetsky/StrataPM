import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Version stamp shown in the footer: package version · commit · build date.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
let sha = process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || '';
if (!sha) { try { sha = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { sha = 'local'; } }
process.env.VITE_BUILD_LABEL = `v${pkg.version} · ${sha.slice(0, 7)} · built ${new Date().toISOString().slice(0, 10)}`;

export default defineConfig({
  build: { outDir: 'dist', assetsDir: 'assets', sourcemap: false },
});
