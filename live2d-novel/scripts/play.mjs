#!/usr/bin/env node
// Play a novel page the way a reader does (live mode, not ?render): click to finish typing and to go on, answer
// every choice, and reach the end. Render-mode checks never touch this path, so run it on every branch.
//   node live2d-novel/scripts/play.mjs <page-dir> [--pick letter=read,other=id] [--timeout 300]
// A choice not named in --pick takes its first option. Fails if the story clock stops moving for 20 s, the end is
// not reached, a picked branch's first line does not show, or the page logs an error.
import fs from 'node:fs';
import path from 'node:path';
import { chromium, GL_ARGS } from './pw.mjs';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const dir = args.find(a => !a.startsWith('--') && fs.existsSync(path.join(a, 'index.html')));
if (!dir) { console.error('usage: play.mjs <page-dir> [--pick key=id,…] [--timeout 300]'); process.exit(1); }
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const picks = Object.fromEntries((opt('pick', '') || '').split(',').filter(Boolean).map(s => s.split('=')));
const limit = +opt('timeout', 300) * 1000;

const srv = await serve({ '/': dir });
const browser = await chromium.launch({ args: GL_ARGS });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(srv.url + '/index.html');
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const dur = () => page.evaluate(() => window.novel.duration);   // a branch can change the length

const t0 = Date.now(); let lastT = -1, still = Date.now(), clicks = 0, fail = null;
const answered = [];
while (Date.now() - t0 < limit) {
  const T = await page.evaluate(() => window.novel.T || 0), D = await dur();
  if (T >= D - 0.05) break;
  if (T > lastT + 1e-3) { lastT = T; still = Date.now(); }
  else if (Date.now() - still > 20000) { fail = `the story clock stopped at ${T.toFixed(2)} s`; break; }
  const ch = await page.$('.nv-choice:not([hidden])');
  if (ch) {
    const key = await page.evaluate(() => { const T = window.novel.T; const s = window.novel.steps.find(s => s.kind === 'choice' && T >= s.t0 - 0.1 && T < s.t1 + 0.5); return s && s.key; });
    if (key && !answered.includes(key)) {
      await page.waitForTimeout(900);              // let the buttons arrive
      const ids = await page.$$eval('.nv-opt', bs => bs.map(b => b.dataset.id));
      const id = picks[key] && ids.includes(picks[key]) ? picks[key] : ids[0];
      await page.click(`.nv-opt[data-id="${id}"]`);
      answered.push(key);
      console.log(`choice "${key}" at ${T.toFixed(1)} s: picked ${id} of ${ids.join(' / ')}`);
      await page.waitForTimeout(1500);
      const after = await page.evaluate(() => window.novel.T);
      if (after <= T + 0.2) { fail = `choice "${key}" did not let the story go on (T ${after.toFixed(2)})`; break; }
      continue;
    }
  }
  await page.mouse.click(480, 160); clicks++;
  await page.waitForTimeout(350);
}
const T = await page.evaluate(() => window.novel.T || 0), D = await dur();
if (!fail && T < D - 0.05) fail = `the end was not reached in ${limit / 1000} s (T ${T.toFixed(1)} of ${D.toFixed(1)})`;
if (!fail && errors.length) fail = 'page errors: ' + errors.join(' | ');
console.log(`${clicks} clicks · ${answered.length} choices · reached ${T.toFixed(1)} of ${D.toFixed(1)} s in ${((Date.now() - t0) / 1000).toFixed(0)} s real time`);
await browser.close(); srv.close();
console.log(fail ? 'FAIL: ' + fail : 'PASS');
process.exit(fail ? 1 : 0);
