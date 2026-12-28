// Files that come wrong or never (src/fetch.js): asked for again, and in the end an error instead of silence.
import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { load } from '../src/fetch.js';

const quick = { stall: 600, wait: 5, tries: 3 };
async function served(answers, f) {      // answers in turn, the last one for ever
  let n = 0; const s = http.createServer((q, r) => answers[Math.min(n++, answers.length - 1)](r)); await new Promise(r => s.listen(0, '127.0.0.1', r));
  try { return await f(`http://127.0.0.1:${s.address().port}`, () => n); } finally { s.closeAllConnections(); s.close(); }
}
const good = r => { r.setHeader('content-type', 'application/json'); r.end('{"a":1}'); }, page = r => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end('<!DOCTYPE html>'); }, mute = () => {}, half = r => { r.setHeader('content-length', 99); r.write('{"a"'); };

test('một lần đúng thì chỉ hỏi một lần', () => served([good], async (u, n) => { assert.deepEqual(await load(`${u}/a.json`, 'json', quick), { a: 1 }); assert.equal(n(), 1); }));
for (const [name, bad] of [['trang HTML thay cho tệp', page], ['không trả lời', mute], ['đứt giữa chừng', half], ['lỗi 503', r => { r.statusCode = 503; r.end(); }]]) {
  test(`${name}: hỏi lại`, () => served([bad, good], async u => assert.deepEqual(await load(`${u}/a.json`, 'json', quick), { a: 1 })));
  test(`${name} mãi: báo lỗi`, () => served([bad], async (u, n) => { await assert.rejects(load(`${u}/a.json`, 'json', quick)); assert.equal(n(), 3); }));
}
test('mạng chậm nhưng còn chạy thì không bị cắt', () => served([r => { let i = 0; const s = '[1,2,3,4]', t = setInterval(() => { r.write(s[i]); if (++i === s.length) { clearInterval(t); r.end(); } }, 150); }], async (u, n) => { assert.deepEqual(await load(`${u}/a.json`, 'json', quick), [1, 2, 3, 4]); assert.equal(n(), 1); }));
test('tệp nén .binz được giải nén', () => served([r => r.end(gzipSync('Vũng Tàu'))], async u => assert.equal(await load(`${u}/a.binz`, 'text', quick), 'Vũng Tàu')));
