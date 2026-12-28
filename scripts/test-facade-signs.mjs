import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { applyPlaces } from '../src/places.js';
import { FRONT, HOTEL, SHED, APT, opening } from '../src/facadePlan.js';
import { tradeOf } from './place_names.mjs';
import { insideOf, linesOf, GOODS, ROOM, LOTTERY, RICE, COPY, BOOKS, FISHING, MATERIALS, GOLD, BAKERY,
  BIKES, GARAGE, CLINIC, APPLIANCES, PHONES, COUNTERS, FURNITURE } from '../src/facadeSigns.js';

const cases = [
  [LOTTERY, 'ĐẠI LÝ VÉ SỐ Thành Đạt|ĐẠI LÝ VÉ SỐ TRẦN PHÚ|ĐẠI LÝ VÉ SỐ|ĐẠI LÝ XỔ SỐ KIẾN THIẾT PHÚ TÀI 28|Đại Lý Vé Số PHÚ QUÝ|ĐẠI LÝ VÉ SỐ C72|ĐẠI LÝ VÉ SỐ 7'],
  [RICE, 'TIỆM GẠO|TIỆM GẠO TUẤN KHANH|TIỆM GẠO TÙNG LINH|CỬA HÀNG GẠO'],
  [COPY, 'PHOTOCOPY 134|PHOTO IN GIANG|PHOTOCOPY KHANH|PHOTOCOPY TÂN TÍN'],
  [BOOKS, 'NHÀ SÁCH THƯ QUÁN|NHÀ SÁCH BẠCH ĐẰNG|DỤNG CỤ HỌC SINH CÔ LÝ'],
  [FISHING, 'NGƯ LƯỚI CỤ BỬU QUYÊN|TIỆM ĐỒ CÂU Phượng Huỳnh|CƠ SỞ MUA BÁN DÂY THỪNG'],
  [MATERIALS, 'VLXD TIẾN|XƯỞNG ĐÁ HOA CƯƠNG|CỬA HÀNG VẬT LIỆU XÂY DỰNG QUỲNH ĐIỆP'],
  [APPLIANCES, 'SIÊU THỊ ĐIỆN MÁY - NỘI THẤT CHỢ LỚN|ĐIỆN TỬ|CỬA HÀNG ĐIỆN TỬ VŨ|ĐIỆN LẠNH THANH LÝ NGUYỄN NGÀ'],
  [GOLD, 'DOJI|TIỆM VÀNG KIM MINH|TIỆM BẠC KIM NGUYÊN'],
  [BAKERY, "DAVI BAKERY|Yumē Bakery|Queen's BAKERY|BAKERY TƯỜNG VÂN|TIỆM BÁNH NGUYỆT TÚ|LÒ BÁNH MÌ THÀNH|TIỆM BÁNH ĐỨC TƯỜNG VÂN"],
  [0, 'QUÁN CƠM HẢI SƠN|BÊ THUI CẦU MÓNG|LẨU CÁ ĐUỐI ÚT MƯỜI|BÁNH CANH GHẸ|CƠM TẤM 103|HỦ TÍU MỰC SỮA|PHỞ QUYỀN|NHÀ HÀNG HẢI SẢN LÂM ĐƯỜNG'],
  [1, 'Café 371|Chè Hoa Lan|CAFE TƯỜNG GIANG|CÀ PHÊ MUỐI CHÚ LONG|RAU MÁ 67|TRẠM Cà Phê'],
  [2, 'TẠP HÓA HẢI SƠN|TẠP HOÁ MINH ANH|TẠP HÓA|WinMart+|FamilyMart|GIÁ TỐT FOOD MART'],
  [3, 'VỰA HẢI SẢN THÀNH PHÁT|Vựa Hải Sản BỜ BIỂN|VỰA CUA GHẸ NGA THU'],
  [4, 'SHOP QUẦN ÁO|QUẦN ÁO - GIÀY DÉP - BA LÔ - TÚI XÁCH|BÁN QUẦN ÁO|IVY moda|CANIFA|Shop Thời Trang Phương Anh'],
  [5, 'NHÀ THUỐC LONG CHÂU|NHÀ THUỐC TƯ NHÂN VÂN ANH|NHÀ THUỐC GIA AN|Pharmacity'],
  [6, 'CỬA HÀNG ĐIỆN NƯỚC TRUNG HÒA|CỬA HÀNG ĐỒ SẮT VĂN CHÍNH|Cơ Khí HOÀNG NHÂN|INOX Nghĩa'],
  [7, 'THUẬN HÒA Hotel|NHÀ NGHỈ 602|KHÁCH SẠN NHẬT NGA'],
  [8, 'SALON TÓC NAM LÊ THUYÊN|VIỆN TÓC Thành Đạt|TIỆM TÓC Hoa Trâm|THANH TRÀ GỘI ĐẦU - LÀM MÓNG|TRÍ BARBERSHOP'],
  [9, 'TRỤ SỞ KHU PHỐ 6|BIDV|VietinBank|MARINA TRAVEL'],
  [10, 'Jeny Flower|HOA KIỂNG PHÚ LỘC'],
  [11, 'KARAOKE PARIS|BIA HƠI HÀ NỘI'],
  [BIKES, 'SỬA XE KIM HOÀNG|Sửa xe HOÀNG|ENEOS SỬA XE YẾN NHI|BƠM HƠI VÁ XE|PEGA SƠN THỊNH'],
  [GARAGE, 'GARAGE Ô TÔ HOÀNG LONG|RỬA XE Á CHÂU'],
  [CLINIC, 'NHA KHOA BẠCH ĐẰNG|PHÒNG KHÁM ĐA KHOA THIÊN NAM|TRẠM Y TẾ PHƯỜNG 5'],
  [PHONES, 'thegioididong.com|dienthoaivui|FPT Shop.com.vn|CỬA HÀNG ĐTDĐ HƯƠNG|PHỤ KIỆN ĐIỆN THOẠI HỒNG KHANH|Viettel Store'],
  [COUNTERS, 'KÍNH THUỐC|THẾ GIỚI MẮT KÍNH|Salem OPTICAL'],
  [FURNITURE, 'GHẾ MASSAGE TOSHIKO|ĐỒ GỖ TỰ NHIÊN GIÁ RẺ PHI HÙNG'],
  [ROOM, 'HOA|THIỀU HOA|HOA TIÊU TÂN CẢNG|HÒA HẠNH|HOÀNG SƠN|LINH SƠN CỔ TỰ|THANG MÁY THIÊN PHÁT|MỘC TRÂM|MINH & QUÂN|Gia Hân.com|ĐẠI LÝ CHÍNH THỨC']
];

test('interiors inferred from photographed signs, including the coarse trade stored by fronts_apply', () => {
  const dir = new URL('../data/raw/fronts_hand/', import.meta.url), signs = new Set();
  for (const file of readdirSync(dir).filter(f => f.endsWith('.json')))
    for (const { sign } of JSON.parse(readFileSync(new URL(file, dir)))) if (sign?.text) signs.add(sign.text);
  for (const name of ['SIÊU THỊ ĐIỆN MÁY - NỘI THẤT CHỢ LỚN', 'MINH & QUÂN', 'Đại Lý Vé Số PHÚ QUÝ', 'Yumē Bakery', 'Gia Hân.com', 'NHÀ SÁCH BẠCH ĐẰNG']) signs.add(name); // boards that now stand on src/sites/cholonnan, tracungdinh, vtsleki, aroma and lamsonsquare
  const tested = new Set();
  for (const [expected, names] of cases) for (const name of names.split('|')) {
    assert.ok(signs.has(name), name);
    const id = tradeOf(name, 'unknown'), trade = id >= 0 && id < 12 ? id : 9;
    assert.equal(insideOf(name, trade, true), expected, name);
    assert.equal(insideOf(name.normalize('NFD'), trade, true), expected, name);
    assert.ok(expected >= 0 && expected < GOODS);
    tested.add(name);
  }
  assert.ok(tested.size >= 80);
});

test('ambiguous words and partial matches do not imply a shop', () => {
  for (const text of ['vàng', 'sơn', 'gạo', 'kính', 'photocopying', 'xvé số', 'quánx', 'bánhx'])
    assert.equal(insideOf(text, 2, true), ROOM, text);
  assert.equal(insideOf('nhà may', 9, true), 4);
  assert.equal(insideOf('BỆNH VIỆN CHỢ RẪY', 9, true), CLINIC); // the board now stands on src/sites/clinic274
  assert.equal(insideOf('nhôm kính', 10, true), MATERIALS);
  assert.equal(insideOf('đại lý sơn', 2, true), MATERIALS);
});

test('trade stays together above the larger name', () => {
  for (const [trade, name] of [['ĐẠI LÝ VÉ SỐ', 'TRẦN PHÚ'], ['ĐẠI LÝ VÉ SỐ', 'Thành Đạt'], ['ĐẠI LÝ VÉ SỐ', '7'],
    ['TIỆM GẠO', 'TUẤN KHANH'], ['PHOTOCOPY', '134'], ['NHÀ THUỐC TƯ NHÂN', 'MINH PHÁT'], ['SALON TÓC NAM', 'LÊ THUYÊN']]) {
    const lines = linesOf(trade + ' ' + name);
    assert.deepEqual(lines.map(([text]) => text), [trade, name]);
    assert.ok(lines[0][1] < lines[1][1]);
  }
  assert.deepEqual(linesOf('ĐẠI LÝ VÉ SỐ'), [['ĐẠI LÝ VÉ SỐ', 1]]);
});

test('a ground-floor tenant overrides the lobby without duplicating the sign', () => {
  for (const type of [HOTEL, SHED, APT]) {
    const board = { text: 'TIỆM ĐỒ CÂU Phượng Huỳnh', trade: 9, where: 'full width' };
    const w = { kind: FRONT, units: 1, looks: [{ hand: true, ground: 5, board }] };
    applyPlaces([{ cx: 0, cz: 0, front: 0, walls: [w], type }]);
    assert.equal(w.boards.length, 1);
    const f = w.fronts[0];
    assert.equal(f.signs.length, 0);
    assert.equal(f.goods, FISHING);
    assert.equal(opening(0, type, FRONT, f.what, 5, 0, 0, 1, 4)[4], 5);
  }
});
