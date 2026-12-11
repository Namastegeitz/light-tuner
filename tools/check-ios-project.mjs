// Checks the generated Xcode project without a Mac: it must parse, and every id it mentions must exist.
import { readFileSync } from 'node:fs';

const text = readFileSync('apps/ios/LightTuner.xcodeproj/project.pbxproj', 'utf8').replace(/^\/\/ !\$\*UTF8\*\$!\n/, '');
let i = 0;
const fail = (m) => { throw new Error(`${m} at ${i}: ${JSON.stringify(text.slice(i, i + 40))}`); };
const skip = () => { for (;;) { const m = /^(\s+|\/\*[\s\S]*?\*\/)/.exec(text.slice(i)); if (!m) return; i += m[0].length; } };
function value() {
  skip();
  const c = text[i];
  if (c === '{') { i++; const o = {}; for (;;) { skip(); if (text[i] === '}') { i++; return o; } const k = value(); skip(); if (text[i++] !== '=') fail('expected ='); o[k] = value(); skip(); if (text[i++] !== ';') fail('expected ;'); } }
  if (c === '(') { i++; const a = []; for (;;) { skip(); if (text[i] === ')') { i++; return a; } a.push(value()); skip(); if (text[i] === ',') i++; else if (text[i] !== ')') fail('expected , or )'); } }
  if (c === '"') { const m = /^"((?:[^"\\]|\\.)*)"/.exec(text.slice(i)) ?? fail('bad string'); i += m[0].length; return JSON.parse(`"${m[1]}"`); }
  const m = /^[A-Za-z0-9_./$:-]+/.exec(text.slice(i)) ?? fail('bad word'); i += m[0].length; return m[0];
}
const root = value();
skip();
if (i !== text.length) fail('extra text');
const objects = root.objects, ids = new Set(Object.keys(objects));
const missing = [];
const walk = (v, where) => {
  if (typeof v === 'string') { if (/^[0-9A-F]{24}$/.test(v) && !ids.has(v)) missing.push(`${where} -> ${v}`); }
  else if (Array.isArray(v)) v.forEach((x) => walk(x, where));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
};
walk(objects, 'objects');
walk(root.rootObject, 'rootObject');
if (missing.length) throw new Error(`Missing ids:\n${missing.join('\n')}`);
const targets = Object.values(objects).filter((o) => o.isa === 'PBXNativeTarget');
for (const t of targets) {
  const cfgs = objects[t.buildConfigurationList].buildConfigurations.map((c) => objects[c].buildSettings);
  console.log(`${t.name}: ${t.buildPhases.map((p) => objects[p].isa.replace(/^PBX|BuildPhase$/g, '')).join(', ')} | folders ${t.fileSystemSynchronizedGroups.map((g) => objects[g].path).join(', ')} | ${cfgs[0].PRODUCT_BUNDLE_IDENTIFIER}`);
}
console.log(`Project parses: ${ids.size} objects, ${targets.length} targets, every id resolves.`);
