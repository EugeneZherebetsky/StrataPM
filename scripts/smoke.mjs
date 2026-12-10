// Smoke test: builds nothing, serves ./dist with `vite preview` and clicks through the main flows.
// Run: npm run build && npm run smoke   (set CHROMIUM_PATH to use a preinstalled browser)
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const failures = [];
const check = (ok, what) => { console.log(`${ok ? '✓' : '✕'} ${what}`); if (!ok) failures.push(what); };

// 1. Names that must never appear in the public build.
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)]);
const text = files('dist').filter(f => /\.(html|js|css|json)$/.test(f)).map(f => readFileSync(f, 'utf8')).join('\n');
check(!/nissan|renault|accenture/i.test(text), 'no forbidden company names in dist');

const server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: 'silent' });
const url = 'http://localhost:4174/';
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.click('#nav-all');
  check(await page.isVisible('#heroFull') && !(await page.isVisible('#heroCompact')), 'first-time visitor sees the full intro');
  await page.selectOption('#roleSelect', 'exec');
  check(!(await page.isVisible('#heroFull')) && await page.isVisible('#heroCompact'), 'other roles get the compact header');
  await page.click('#nav-all');

  for (const v of ['portfolio', 'list', 'kanban', 'gantt', 'governance']) {
    await page.click(`#tab-${v}`);
    check((await page.getAttribute(`#tab-${v}`, 'aria-selected')) === 'true' && (await page.innerText('#viewCanvas')).length > 50, `${v} view renders`);
  }
  await page.click('#tab-portfolio');
  await page.selectOption('#regionSelect', 'EU');
  const euCount = +(await page.innerText('#nav-all span:last-child'));
  await page.selectOption('#regionSelect', 'all');
  check(euCount > 0 && euCount < +(await page.innerText('#nav-all span:last-child')), 'region filter narrows the workstreams');
  await page.selectOption('#ccySelect', 'USD');
  check((await page.innerText('#viewCanvas')).includes('$'), 'currency switch shows dollars');
  await page.selectOption('#ccySelect', 'EUR');
  await page.selectOption('#themeSelect', 'dark');
  check(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme applies');
  await page.selectOption('#themeSelect', 'light');
  check((await page.innerText('#viewCanvas')).includes('rebaselined'), 'rebaselined count on the portfolio');
  check(await page.locator('#benefitsSection tbody tr').count() > 5, 'benefits tracker lists benefits');
  check(await page.locator('#viewCanvas svg[aria-label*="trend"]').count() === 18, 'CPI/SPI sparklines on all 9 programmes');

  await page.click('#tab-governance');
  check(await page.locator('#gateReadiness tbody tr').count() === 9, 'stage-gate readiness for 9 programmes');
  check(await page.locator('#vendorSection tbody tr').count() === 8, 'supplier and contract view lists 8 contracts');
  check(await page.locator('#viewCanvas abbr.gloss-abbr').count() > 5, 'glossary tooltips on abbreviations');
  await page.click('text=＋ Add item');
  await page.fill('#raidTitle', 'Smoke test risk');
  await page.click('#raidModal button[type=submit]');
  check((await page.innerText('#viewCanvas')).includes('Smoke test risk'), 'RAID item can be added');
  await page.click('text=＋ Log decision');
  await page.fill('#decTitle', 'Smoke test decision');
  await page.click('#decModal button[type=submit]');
  check((await page.innerText('#decisionLog')).includes('Smoke test decision'), 'decision can be logged');

  await page.click('#helpBtn');
  await page.click('#helpModal >> text=Glossary');
  check(await page.isVisible('#helpModal'), 'help panel opens');
  await page.keyboard.press('Escape');
  check(!(await page.isVisible('#helpModal')), 'Esc closes help');

  await page.click('#packBtn');
  check(/decisions needed/i.test(await page.innerText('#packModal')), 'steering pack opens');
  await page.keyboard.press('Escape');

  await page.reload();
  check(await page.evaluate(() => state.raid.some(r => r.title === 'Smoke test risk')), 'changes survive a reload');

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  mobile.on('pageerror', e => errors.push('mobile: ' + e.message));
  await mobile.goto(url);
  check(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no horizontal scroll on a phone');

  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
} finally {
  await browser.close();
  await new Promise(r => server.httpServer.close(r));
}
console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll smoke checks passed.');
process.exit(failures.length ? 1 : 0);
