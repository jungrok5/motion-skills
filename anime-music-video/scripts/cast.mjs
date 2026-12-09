// anime-music-video · cast.mjs — render a cast sheet page and fail on its body problems (joint limits, a sliding
// pivot foot). The sheet is drawn before any shot is written; look at the PNG and score it (references/BRIEF.md).
//   node <skill>/scripts/cast.mjs cast.html            → out/cast.png
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const page$ = resolve(args.find(a => a.endsWith('.html')) || '');
if (!existsSync(page$)) { console.error('usage: cast.mjs <cast.html> [--out out/cast.png]'); process.exit(1); }
const out = resolve(opt('out', 'out/cast.png')); mkdirSync(resolve(out, '..'), { recursive: true });
const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(pathToFileURL(page$).href);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 }).catch(() => errors.push('never ready'));
const problems = await page.evaluate(() => window.CAST_PROBLEMS || []);
await page.locator('canvas').screenshot({ path: out });
await browser.close();
console.log(out);
for (const e of errors) console.log('FAIL page: ' + e);
for (const p of problems) console.log('FAIL ' + p);
console.log(errors.length + problems.length ? `${errors.length + problems.length} problem(s)` : 'ok   cast sheet: every pose within its joint limits, the turn keeps its pivot foot planted');
process.exit(errors.length + problems.length ? 1 : 0);
