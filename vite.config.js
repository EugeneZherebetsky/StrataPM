import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Version stamp shown in the footer: package version · commit · build date.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
let sha = process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || '';
if (!sha) { try { sha = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { sha = 'local'; } }
process.env.VITE_BUILD_LABEL = `v${pkg.version} · ${sha.slice(0, 7)} · built ${new Date().toISOString().slice(0, 10)}`;

// Cloudflare Web Analytics (cookie-free). Set CF_BEACON_TOKEN as a build variable in
// Cloudflare (Workers & Pages > stratapm > Settings > Build > Variables). No token, no beacon.
const beaconToken = (process.env.CF_BEACON_TOKEN || '').replace(/[^a-zA-Z0-9]/g, '');
const cfBeacon = {
  name: 'cf-web-analytics',
  transformIndexHtml(html) {
    if (!beaconToken) return html;
    return html.replace('</body>', `  <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${beaconToken}"}'></script>\n</body>`);
  },
};

export default defineConfig({
  plugins: [cfBeacon],
  build: { outDir: 'dist', assetsDir: 'assets', sourcemap: false },
});
