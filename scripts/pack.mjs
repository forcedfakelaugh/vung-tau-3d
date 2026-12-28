// Web servers do not compress .bin files, so the page loads gzipped copies and unpacks them itself (.binz: with .gz some servers would unpack them on the way).
// Run after far_looks.mjs: node scripts/pack.mjs
import fs from 'node:fs'; import zlib from 'node:zlib';
for (const f of ['height', 'far']) { const at = e => new URL(`../public/data/${f}.${e}`, import.meta.url), d = zlib.gzipSync(fs.readFileSync(at('bin')), { level: 9 }); fs.writeFileSync(at('binz'), d); console.log(`${f}.binz`, d.length, 'bytes'); }
