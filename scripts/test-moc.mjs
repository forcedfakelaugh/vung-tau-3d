import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { plainWalls } from '../src/sites/plainwalls.js';

// Places people steer by: petrol stations, school walls, a health station, temple gates. Limits [triangles full, light] and words that a local looks for.
const SITES = {
  cotdien3t2: [600, 500, []], biencao3t2: [260, 260, ['CHIỀU CAO', 'AN TOÀN']],
  lavida: [1500, 1200, ['CHO THUÊ SHOPHOUSE THƯƠNG MẠI']],
  kebaidau: [500, 500, ['SAIGON']],
  kevennui: [500, 500, []],
  kedoc: [500, 500, []],
  vietteltranphu: [500, 500, ['viettel']],
  daytranphu: [500, 500, []],
  nhalamtranphu: [500, 500, []],
  choptranphu: [500, 500, []],

  maingoitp: [2100, 1750, []], dohagarden: [600, 600, ["DOHA GARDEN"]], caodangdaukhi: [700, 700, ["TRƯỜNG CAO ĐẲNG", "DẦU KHÍ"]],
  hongnhung: [500, 500, ["HỒNG NHUNG", "ĐỨC ANH", "KIM PHÁT ĐẠI NAM"]], daiduongtp: [500, 500, ["ĐẠI DƯƠNG", "THẮNG LỢI", "DŨ HƯNG"]],
  petro3t2: [9000, 3500, ['PETROLIMEX', 'XĂNG RON 95-III']], xdsaomai: [9000, 3500, ['SAO MAI']], npl02: [9000, 3500, ['NGỌC PHƯƠNG LINH 02']], petro101: [9000, 3500, ['PETROLIMEX']],
  ththangtam: [9000, 3500, []], thcshkn: [9000, 3500, ['HUỲNH KHƯƠNG NINH']], thlytutrong: [9000, 3500, ['LÝ TỰ TRỌNG']], thhoabinh: [9000, 3500, []], tramytep1: [9000, 3500, ['TRẠM Y TẾ PHƯỜNG 1']],
  tinhkhucvang: [9000, 5000, ['Tình Khúc Vàng', 'NGỌC HƯỜNG', 'PHƯƠNG ANH', 'Hiên Plink', 'Pharmacity']], loc661: [9000, 3500, ['MÁY LỌC NƯỚC', 'GẠO THÁI HIỀN', 'SAO MAI', 'HÀNG NHẬT BẢN']], goc779: [9000, 4500, ['Café X-MEN', 'KLC', 'GHẾ MASSAGE CHÍNH HÃNG']],
  hoteltcd: [9000, 5000, ['HOTEL', 'XING FU TANG', 'GS25']], phonggiaoduc: [9000, 3500, ['GIÁO DỤC', 'ĐÀO TẠO']], winbilliard: [9000, 3500, ['Win Billiard', 'PAROS']], bhxtcd: [9000, 3500, ['Bách hóa XANH', 'QUÁN NHÀ']], cong78a: [2000, 1500, ['78A']], botbaitruoc: [2000, 1500, []],
  ubndp1: [9000, 3500, []], thongnhat50: [9000, 3500, ['Pickleball', 'THỐNG NHẤT', 'Budweiser']], bidavenus: [9000, 3500, ['BILLIARDS CLUB']], vuonda: [9000, 3500, ['RUỘNG', 'FOOD GARDEN', 'Trâm']],
  laubo69: [9000, 3500, ['LẨU BÒ 69', 'TÝ RÒM', 'HOP CAFÉ']], biahoitn: [9000, 3500, ['BIA HƠI HÀ NỘI', 'GIÓ HÀ NỘI', 'QUÁN ★ NHẬU', 'Budweiser']],
  moctn: [9000, 3500, ['MỘC', 'BÁNH XÈO RAU RỪNG', 'Thanh Trà']], cozytn: [9000, 3500, ['Cozy', 'TRÀ HOA QUẢ']], maytn: [9000, 3500, ['Mây', 'FOOT AND BODY', 'NƯỚC MÍA']],
  tn2khungtrang: [3000, 3000, []], hoitruongtp: [9000, 6000, ['HỘI TRƯỜNG']], tn2tuong: [9000, 3500, []], tn2choigac: [9000, 3500, []], tn2camdo: [9000, 3500, ['CÔ NÊN', 'AN HUY', 'MINH HÀ', 'Phố Biển']], tn2nhacu: [9000, 3500, []], tn2chao: [9000, 3500, ['BÚN QUẬY PHÚ QUỐC', 'LÒNG HEO']],
  phodieu: [9000, 3500, ['CHÙA PHỔ DIỆU', 'ĐÔNG LÂM TỰ']], hungthang: [9000, 3500, ['HƯNG THẮNG TỰ']], mieubacatlo: [9000, 3500, ['MIẾU BÀ CÁT LỞ']],
  longchaubinhgia: [9000, 6000, ['FPT PHARMA', 'TIỀN', 'TRANG', 'HỦ TIẾU NAM VANG']], hem154binhgia: [9000, 4500, ['ÚT LỰC', 'Lẩu Bò Mông Cổ', 'Green']], minhdangbinhgia: [9000, 3500, ['THÁI SƠN QUÁN', '231 BẾN THÀNH', 'TUBORG']],
  kiddietown: [9000, 4500, ['107 BÌNH GIÃ', 'KANSAI', 'MẦM NON', 'GAS']], nhau79binhgia: [9000, 3500, ['QUÁN NHẬU', '79', 'QUẢNG CÁO']], banhkhot18: [9000, 3500, ['BÁNH KHỌT 18 VŨNG TÀU', 'coffee BMT', 'Spa Thu Dương 39']],
  pctgoc: [3000, 2000, ['Good Morning', 'VIET NAM']], pcttay: [9000, 5500, ['Green', 'GLORY 37', 'COFFEE-BAR', 'DOWNUNDER', 'Bình An Restaurant', 'SUN HILL HOTEL']], pctvui: [3000, 2500, ['Vui', 'Hotel & Apartment']], pctdong: [9000, 5500, ['XUÂN', 'NINH', 'HOTEL DE SAM', 'ĐỨC', 'LUCA', 'Camy Hotel', 'LẨU CÁ ĐUỐI']],
  pctbien: [1300, 1150, ['NOVENA', 'THE COAST HOTEL']], pctgrand: [1150, 800, ['3H GRAND HOTEL', 'TẠP HÓA MINH CHÂU']],
  pctcot: [3000, 2500, []], pctlau: [3000, 2500, ['HOTEL & APARTMENT', 'LẨU CÁ']], pctduc: [3000, 2500, ['TẠP HÓA ĐỨC HÒA']],
  utmuoi: [9000, 3500, ['CÔ BA VŨNG TÀU', 'LẨU CÁ ĐUỐI ÚT MƯỜI', 'CHỢ ỐC']], petrohht: [9000, 3500, ['PETROLIMEX']], acbhht: [9000, 3500, ['the ship', 'ACBS']], tuktuk: [9000, 3500, ['TUK TUK', 'BÀ SÁU', 'DAVI']],
  lughht: [9000, 3500, ['LUG', 'thegioididong']], aroma: [9000, 5000, ['AROMA CENTER', 'HỦ TIẾU MỰC', 'Gia hân']], mttq: [9000, 4500, ['ỦY BAN MTTQ VIỆT NAM']], botgarden: [9000, 3500, ['BOT Garden']], icool: [9000, 5000, ['I•COOL', 'NEW', 'CARIBAN COFFEE', 'BẢO TÍN', 'CIRCLE K', 'Motel HÙNG HẠNH']],
  'bacu-trai1': [9000, 4000, ['JUNO', 'FPT', 'MINH THANH 2']], 'bacu-phai1': [9000, 4000, ['ADAM STORE', 'NHÀ SÁCH THƯ QUÁN', 'Mashimaru']], 'bacu-trai2': [9000, 4000, ['DOJI', 'ĐẠI HÙNG', 'IVY', 'Salem']],
  'bacu-trai3': [9000, 4000, ['COUPLE TX', '160', 'M90', 'GIA BẢO 1']], 'bacu-phai2': [9000, 4000, ['GIÀY MBN', 'QUỸ ĐẤT', 'mattana', 'JAMUN']], bacunam: [9000, 4000, ['Vietnam Airlines', 'KOI Thé', 'Mây Nhấp Nhấp']],
  chuavanphuoc: [9000, 4500, ['CHÙA VẠN PHƯỚC']], truongnth: [9000, 3500, ['ĐẠO ĐỨC']], duongsach: [9000, 3500, ['KEM TRÀNG TIỀN', 'MARY BOOK']],
  vtsthap: [1500, 1500, []], vtsbautrung: [9000, 3500, []], vtsleki: [9000, 5000, ['LÊ KI MA', 'PVI', '88', 'PHÚ QUÝ', 'PINK BILLIARDS CLUB', 'HỦ TIẾU MỰC', 'BÁNH CANH GHẸ', 'CÔ TƯ']], vtscaosu: [9000, 5000, ['CAO SU HOTEL', 'CHÚ Ý KHI LÁI']],
  hh2oc: [9000, 3500, ['LẨU', 'CÁ ĐUỐI', 'ỐC 34', 'THIÊN TÂN', '34']], hh2ngocdiem: [9000, 4500, ['HỦ TIẾU QUỐC', 'NGỌC DIỄM', '89', 'GIA AN']], hh2huynh: [9000, 3500, ['PHỞ', 'Huỳnh Anh']], hh2tuan: [9000, 4500, ["AMY'S WINE HOUSE", 'PHÚ TÀI', 'TẤM BẾN ĐÌNH']], hh2vanhoa: [9000, 3500, ['TRUNG TÂM VĂN HÓA, THỂ THAO', 'TRỤ SỞ KHU PHỐ']],
  vtsosc: [9000, 3500, []], vtsdoi: [9000, 5000, ['UP', 'SHOWROOM']], vtslietsi: [9000, 5000, ['CÁ ĐUỐI', 'Cơm niêu', 'BÃI GIỮ XE']],
};
const pen = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 50 }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
async function made(plan, build, small, id) {
  const words = new Set(), kinds = new Set(); let tris = 0, px = 0, py = 8, row = 0, seed = 7; const size = 2048;
  const paint = (w, h, draw) => { if (px + w + 8 > size) { px = 0; py += row + 8; row = 0; } assert.ok(w <= size && py + h <= size, 'picture sheet is full'); px += w + 8; row = Math.max(row, h); pen.fillText = t => words.add(t); draw(pen, w, h); return [0, 0, 1, 1]; };
  const kit = { THREE, small, site: plan, roads: [], land: () => 0, random: () => (seed = seed * 16807 % 2147483647) / 2147483647, paint, post() {}, wall() {}, lamp() {},
    sign: (s, o = {}) => paint(o.w ?? 512, o.h ?? 128, () => [s].flat().forEach(t => words.add(t))),
    mesh(g, color, o = {}) { const m = new THREE.Mesh(g); m.userData = { color, kind: 'matt', ...o }; return m; } };
  const root = plainWalls(kit, id, await build(kit)); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh || small && o.userData.fine) return; const p = o.geometry.attributes.position; for (const v of p.array) assert.ok(Number.isFinite(v), 'broken corner'); tris += (o.geometry.index ?? p).count / 3; kinds.add(o.userData.kind); });
  return { tris, words, kinds };
}
const world = JSON.parse(fs.readFileSync(new URL('../public/data/world.json', import.meta.url)));
const gap = (x, z, ax, az, bx, bz) => { const u = bx - ax, v = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))); return Math.hypot(x - ax - u * t, z - az - v * t); };
function deepest(x, z) { let d = Infinity; for (const [, w, l] of world.roads) for (let i = 0; i + 3 < l.length; i += 2) if (Math.abs(l[i] - x) < 400 || Math.abs(l[i + 2] - x) < 400) d = Math.min(d, gap(x, z, l[i], l[i + 1], l[i + 2], l[i + 3]) - w / 2); return d; }

for (const [id, [full, light, read]] of Object.entries(SITES)) test(id, async () => {
  const plan = (await import(`../src/sites/${id}/plan.js`)).default, build = (await import(`../src/sites/${id}/build.js`)).default;
  for (const small of [false, true]) {
    const m = await made(plan, build, small, id), most = small ? light : full;
    if (process.env.SHOW) console.log(id, small ? 'light' : 'full', m.tris); assert.ok(m.tris <= most, `${m.tris} triangles, ${most} allowed`); assert.ok(m.kinds.size <= 3);
    for (const w of read) assert.ok([...m.words].some(t => t.includes(w)), `no word ${w}`);
    for (const w of m.words) assert.ok(!/\d{7}|[*]|\p{Extended_Pictographic}/u.test(w), `phone number or glyph: ${w}`);
  }
  for (const { ring, open } of plan.houses) if (!open) for (let i = 0; i < ring.length; i += 2) assert.ok(deepest(ring[i], ring[i + 1]) > .3, `house corner ${ring[i]},${ring[i + 1]} on a carriageway (${deepest(ring[i], ring[i + 1])})`);
  for (const ring of plan.clear) for (let i = 0; i < ring.length; i += 2) assert.ok(deepest(ring[i], ring[i + 1]) > 0, `apron corner ${ring[i]},${ring[i + 1]} on a carriageway (${deepest(ring[i], ring[i + 1])})`);
});

// Các mốc đã có trên Trần Phú vẫn phải dựng được ở cả hai mức khi sửa mặt đường.
for (const id of ['mermaid', 'captreo', 'nhathobenda', 'thichca']) test(id, async () => {
  const plan = (await import(`../src/sites/${id}/plan.js`)).default;
  const build = (await import(`../src/sites/${id}/build.js`)).default;
  for (const small of [true, false]) {
    const { tris, words } = await made(plan, build, small, id);
    const budget = { mermaid: 3000, captreo: 13200, nhathobenda: 6500, thichca: 25100 };
    assert.ok(tris > 0 && (!small || tris <= budget[id]), id + ' ' + tris);
    if (id === 'nhathobenda') assert.ok(words.has('GIÁO XỨ') && words.has('BẾN ĐÁ'));
    if (id === 'thichca') assert.ok(words.has('THÍCH CA PHẬT ĐÀI'));
    if (id === 'captreo') assert.ok(words.has('NHÀ GA 1'));
    if (process.env.SHOW) console.log(id, small ? 'light' : 'full', tris);
  }
});

// Nhóm mốc dựng chung (`by`): mọi thành viên phải có mặt, hình phải vừa một tấm.
{
  const { together, kinOf } = await import('../src/sites/together.js');
  const plans = await Promise.all(fs.readdirSync(new URL('../src/sites/', import.meta.url), { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(new URL(`../src/sites/${d.name}/plan.js`, import.meta.url))).map(async d => ({ ...(await import(`../src/sites/${d.name}/plan.js`)).default, id: d.name })));
  for (const p of plans) if (p.by) test(`${p.id} thuộc nhóm ${p.by}`, () => { const host = plans.find(q => q.id === p.by); assert.ok(host && !host.by, 'mốc chủ phải có thật và không thuộc nhóm khác'); });
  for (const host of plans) if (kinOf(host, plans).length > 1) test(`nhóm ${host.id}`, async () => {
    const kin = kinOf(host, plans), builds = Object.fromEntries(await Promise.all(kin.map(async q => [q.id, (await import(`../src/sites/${q.id}/build.js`)).default])));
    for (const small of [false, true]) {
      let all, used; for (const fit of [1, .8, .64, .5, .4]) try { all = await made(host, kit => together(kit, host, plans, builds, fit), small); used = fit; break; } catch (e) { if (e.message !== 'picture sheet is full' || fit === .4) throw e; }
      if (process.env.SHOW) console.log('nhóm', host.id, small ? 'light' : 'full', all.tris, 'hình', used);
      assert.ok(all.kinds.size <= 2);
      for (const q of kin) { const one = await made(q, builds[q.id], small); for (const w of one.words) assert.ok(all.words.has(w), `${q.id} thiếu trong nhóm: ${w}`); }
    }
  });
}

test('3 Tháng 2: bách tán chừa trục nhìn từ điểm 5 tới đài Liệt sĩ', async () => {
  const { default: plan, HEART } = await import('../src/sites/dailietsi/plan.js');
  const build = (await import('../src/sites/dailietsi/build.js')).default;
  const [x,z] = plan.at, c = Math.cos(plan.turn), s = Math.sin(plan.turn);
  const trees = plan.garden.filter(t => t[4] === 'tung');
  assert.ok(trees.length >= 18);
  for (const [u,v] of trees) {
    const a = x+u*c+v*s, b = z-u*s+v*c;
    assert.ok(deepest(a,b) > .3);
    assert.ok(gap(a,b,1108.3,-1454.7,x+HEART[0],z+HEART[1]) > 4);
  }
  for (const small of [false,true]) {
    const m = await made(plan,build,small);
    assert.ok(m.tris <= (small ? 24000 : 29000));
  }
});
