#!/usr/bin/env node
// Packs a Figma script (figma/0*.js or scripts/figma-audit.js) into the smallest
// paste for one use_figma call: comments, indentation and blank lines removed,
// strings untouched, the result syntax-checked. Prints to stdout.
//
//   node scripts/figma-pack.mjs figma/03-components.js [--content my-content.js]
//   node scripts/figma-pack.mjs scripts/figma-audit.js --page Classic [--only L2,L8]
//
// --content <file>  replaces the script's `const CONTENT = {...};` block with the
//                   file's own `const CONTENT = {...};` (keep your product there)
// --page <name>     sets PAGE in the audit
// --only <ids>      keeps only these audit checks (D1 D2 D3 L1 to L8 T1); the
//                   prelude and the report always stay. Run the full audit at the end.
// --stats           prints sizes to stderr

import fs from 'node:fs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && !/^--/.test(args[args.indexOf(a) - 1] || ''));
const opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : null; };
if (!file) { console.error('usage: figma-pack.mjs <script.js> [--content file] [--page name] [--only L2,L8] [--stats]'); process.exit(2); }
let src = fs.readFileSync(file, 'utf8');
const raw = src.length;

// The CONTENT block runs from `const CONTENT = {` to the first line that is exactly `};`.
function contentBlock(s) {
  const a = s.indexOf('const CONTENT = {');
  if (a < 0) return null;
  const b = s.indexOf('\n};', a);
  return b < 0 ? null : [a, b + 3];
}
if (opt('content')) {
  const own = fs.readFileSync(opt('content'), 'utf8');
  const from = contentBlock(own), to = contentBlock(src);
  if (!from || !to) { console.error('no `const CONTENT = {` ... `};` block found'); process.exit(2); }
  src = src.slice(0, to[0]) + own.slice(from[0], from[1]) + src.slice(to[1]);
}
if (opt('page') !== null && opt('page') !== undefined) src = src.replace(/const PAGE = '[^']*';/, `const PAGE = ${JSON.stringify(opt('page'))};`);
if (opt('only')) {
  const keep = new Set(opt('only').split(/[,\s]+/).filter(Boolean));
  src = src.replace(/\/\/ @part (\w+)\n[\s\S]*?\/\/ @end\n/g, (m, id) => (keep.has(id) ? m : ''));
  src = src.replace(/const ONLY = \[[^\]]*\];/, `const ONLY = ${JSON.stringify([...keep])};`);
}

// Strip comments outside strings, template literals and their ${} expressions.
function strip(s) {
  let o = '', i = 0;
  const stack = [];
  while (i < s.length) {
    const c = s[i], top = stack[stack.length - 1];
    if (top === "'" || top === '"') {
      o += c;
      if (c === '\\') { o += s[i + 1]; i += 2; continue; }
      if (c === top) stack.pop();
      i++; continue;
    }
    if (top === '`') {
      o += c;
      if (c === '\\') { o += s[i + 1]; i += 2; continue; }
      if (c === '`') stack.pop();
      else if (c === '$' && s[i + 1] === '{') { o += '{'; stack.push('{'); i += 2; continue; }
      i++; continue;
    }
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i + 2) + 2; continue; }
    if (c === "'" || c === '"' || c === '`') stack.push(c);
    else if (c === '{' && top === '{') stack.push('{');
    else if (c === '}' && top === '{') stack.pop();
    o += c; i++;
  }
  return o;
}
let out = strip(src).split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
try { new (Object.getPrototypeOf(async function () {}).constructor)(out); }
catch (e) { console.error('packed script does not parse: ' + e.message); process.exit(1); }
if (out.length > 50000) { console.error(`packed script is ${out.length} characters, over the 50,000 use_figma limit`); process.exit(1); }
process.stdout.write(out + '\n');
if (args.includes('--stats')) console.error(`${file}: ${raw} raw, ${out.length} packed (${Math.round((100 * out.length) / raw)}%)`);
