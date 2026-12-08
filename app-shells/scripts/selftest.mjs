#!/usr/bin/env node
// Self-test for the audit: broken.html must FAIL each of its fourteen seeded defects,
// clean.html must pass with zero FAIL. Exit 0 when the auditor behaves, 1 otherwise.

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const audit = path.join(here, 'audit.mjs');
const widths = process.argv.includes('--fast') ? '1440,390' : '1440,1024,768,390';

function run(fixture) {
  const r = spawnSync(process.execPath, [audit, path.join(here, 'fixtures', fixture), '--json', '--widths', widths], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status === 2 || !r.stdout.trim()) {
    console.error(r.stderr || r.stdout);
    process.exit(2);
  }
  return { code: r.status, report: JSON.parse(r.stdout) };
}

const fails = (report) => report.results.flatMap((r) => r.findings.filter((f) => f.status === 'fail').map((f) => ({ law: r.law, width: r.width, msg: f.msg })));

const expected = [
  { id: 'a', what: 'active pill and focus ring clipped by an overflow hidden group', law: 'L3', test: (m) => /cut by div\.group-body \(overflow hidden\)/.test(m) && /pill shadow/.test(m) },
  { id: 'a', what: 'focus ring clipped', law: 'L3', test: (m) => /focus ring cut by div\.group-body/.test(m) },
  { id: 'b', what: 'icons drift 2px on collapse', law: 'L1', test: (m) => /icon in "Inbox" moves x -2px at rest/.test(m) },
  { id: 'c', what: '1px dividers instead of 0.5px', law: 'L2', test: (m) => /dividers? (are|is) 1px, expected 0\.5px/.test(m) },
  { id: 'c', what: 'two divider colors', law: 'L2', test: (m) => /2 divider colors on light surfaces/.test(m) },
  { id: 'c', what: 'misaligned pane header bottoms', law: 'L2', test: (m) => /pane header bottoms differ by 4px/.test(m) },
  { id: 'd', what: 'transitions run on load', law: 'L5', test: (m) => /ran on load .*width on nav\.nav/.test(m) },
  { id: 'e', what: 'toggle reopen race on outside-click', law: 'L8', test: (m) => /second click on .*Toggle details.* did not restore/.test(m) },
  { id: 'f', what: 'horizontal page scroll at 390px', law: 'L4', test: (m, w) => w === 390 && /page scrolls horizontally/.test(m) },
  { id: 'g', what: 'hairlines stay on a hovered row', law: 'L2', test: (m) => /hover fill does not replace adjacent hairlines/.test(m) },
  { id: 'h', what: 'avatar initials off their ink centre', law: 'D1', test: (m) => /not centred on their ink: .*"SR"/.test(m) },
  { id: 'i', what: 'parent and child nav items current together', law: 'D2', test: (m) => /2 current items .*"Projects" and "Archive"/.test(m) },
  { id: 'j', what: 'content jumps while the sidebar slides out at the drawer breakpoint', law: 'L5', test: (m) => /breakpoint crossing is not one move: .*content edge jumps/.test(m) },
  { id: 'k', what: 'panel title off the main header baseline', law: 'L2', test: (m) => /pane header text baselines differ by/.test(m) },
  { id: 'l', what: 'nav label clipped without an ellipsis', law: 'L3', test: (m) => /labels cut without an ellipsis.*Design system and brand/.test(m) },
  { id: 'm', what: 'page title repeats the current crumb', law: 'D3', test: (m) => /page title "Projects" repeats the current crumb/.test(m) },
  { id: 'm', what: 'page title off the content edge', law: 'D3', test: (m) => /page title starts at .*8px off/.test(m) },
  { id: 'n', what: 'header buttons below 44px on a phone', law: 'L8', test: (m, w) => w === 390 && /targets smaller than 44px/.test(m) },
];

let ok = true;
const check = (cond, label) => { console.log(`${cond ? 'ok  ' : 'BAD '} ${label}`); if (!cond) ok = false; };

console.log(`app-shells audit self-test (widths ${widths})`);
const broken = run('broken.html');
const bf = fails(broken.report);
check(broken.code === 1, 'broken.html exits 1');
for (const e of expected) {
  const hit = bf.find((f) => f.law === e.law && e.test(f.msg, f.width));
  check(!!hit, `defect ${e.id} (${e.what}) caught by ${e.law}${hit ? ` @${hit.width}: ${hit.msg.slice(0, 110)}` : ''}`);
}
const allowed = new Set(['D1', 'D2', 'D3', 'L1', 'L2', 'L3', 'L4', 'L5', 'L8']);
const stray = bf.filter((f) => !allowed.has(f.law));
check(!stray.length, `broken.html has no FAIL outside the seeded laws${stray.length ? `: ${stray.map((f) => `${f.law} @${f.width} ${f.msg}`).join(' | ')}` : ''}`);
const f390only = bf.filter((f) => f.law === 'L4');
check(f390only.every((f) => f.width === 390), 'horizontal scroll reported only at 390px');

const clean = run('clean.html');
const cf = fails(clean.report);
check(clean.code === 0, 'clean.html exits 0');
check(!cf.length, `clean.html has zero FAIL${cf.length ? `: ${cf.map((f) => `${f.law} @${f.width} ${f.msg}`).join(' | ')}` : ''}`);
const s = clean.report.summary;
console.log(`clean.html: ${s.pass} pass, ${s.fail} fail, ${s.skipped} skipped`);
const b = broken.report.summary;
console.log(`broken.html: ${b.pass} pass, ${b.fail} fail, ${b.skipped} skipped`);
console.log(ok ? 'self-test passed' : 'self-test FAILED');
process.exit(ok ? 0 : 1);
