# Vũng Tàu 3D: quy tắc cho agent

Đọc theo thứ tự: file này, rồi `TIEPTUC.md` (đang dở gì, làm tiếp từ đâu), `KEHOACH.md` (kế hoạch, bảng từng tuyến), `docs/KYTHUAT.md`, `src/sites/README.md` (khi dựng địa danh).

## Mục tiêu của chủ dự án
- Người Vũng Tàu, nhất là người xa quê, chạy xe qua thành phố phải thấy thân quen và nhận ra được. Đây là ưu tiên số một.
- Cảnh vật, nhà cửa là bản sao ngoài đời: tên quán thật, logo thật của chuỗi lớn, đúng cỡ và vị trí. Không cốt truyện, không viễn tưởng, không thêm vật không có thật. Không có cầu ra Hòn Bà.
- Thứ tự công sức: địa danh, cửa hàng, cơ quan (trường, bệnh viện, công an, ngân hàng, chùa, nhà thờ) trước; cây và mặt đường sau; xe đậu, đồ lặt vặt cuối cùng và cắt trước tiên khi nặng máy.
- Đường lớn làm trước, xong từng tuyến. Dự án lâu dài.
- Ảnh khác năm thì cảnh khác nhau: mỗi tuyến chọn một ngày ảnh làm chuẩn (Phạm Hồng Thái: 22/6/2025). Bỏ những thứ tạm thời như cờ tang, rào công trình.

## Cách nói chuyện
- Trả lời bằng tiếng Việt đủ dấu, tối đa 3 dòng văn xuôi, trừ khi được yêu cầu viết dài. Không tiêu đề, bảng, mở bài, tóm tắt lại hay câu mời cuối.
- Gọi subagent (Claude, Codex, agy) khi chủ dự án bảo dùng. Lần gần nhất chủ dự án bảo: subagent xong thì dừng.

## Giới hạn bắt buộc
- Token Mapillary nằm trong `.env` (có ký tự `|`): không in ra, không `source`, không đưa vào Git, URL, log. Chỉ dùng qua `get()` trong `scripts/viec/mly.py`. Agent phụ không được đọc `.env`.
- Ảnh chỉ để tham khảo và đo: không làm texture, không chép vào repo. Không dùng Google Maps, Street View để dựng hình. Không đưa người, số điện thoại, biển số xe vào.
- Không gửi tên, email hay chi tiết dự án ra dịch vụ ngoài; User-Agent chung là `osm-city-prototype/0.1`.
- Commit bằng tiếng Việt, không có dòng ghi công. Repo công khai: không push khi chưa được đồng ý; không push nhánh `lich-su-cu` hay nhánh nào khác dựng trên lịch sử cũ.
- Biển hiệu do agent phụ đọc phải được đối chiếu ảnh bằng mắt trước khi đưa lên trang.
- Giao diện không dùng mũi tên chéo hay dấu hoa thị. Không viết lại shader.
- Đo hiệu năng theo máy cơ bản, không theo M5 Pro. Mức Nhẹ tối đa 700 nghìn tam giác, 200 lệnh vẽ; mỗi lần thêm không quá +3 % tam giác, +5 lệnh vẽ.
- Không đụng tới: server vite cổng 5199, thư mục `../vung-tau-3d-map`, tiến trình agy đang mở của chủ dự án.

## Dữ liệu và công cụ
- `../vung-tau-3d-data` (6 GB, ngoài Git, cùng máy): ảnh Mapillary, bản đọc từng phố, `TIEP.md` là nhật ký cũ. Đặt `VUNGTAU_DATA` bằng đường dẫn đầy đủ tới thư mục đó.
- Tọa độ: x = (lon − 107.083) × 109515, z = −(lat − 10.337) × 110574 (nam là +), y hướng lên. Ô 500 m ở `public/data/t/<i>_<j>.json`, i = floor((x + 3839.8) / 500), j = floor((z + 9730.9) / 500).
- Mặt tiền đọc từ ảnh: `data/raw/fronts_hand/<phố>.json`. Nhà thấy trong ảnh mà bản đồ thiếu: `data/raw/houses_seen.json`. Cây: `data/raw/street_trees.json`. Địa danh dựng riêng: `src/sites/<id>/`.
- `bash scripts/rebuild.sh`: dựng lại dữ liệu, khoảng 50 giây.
- `bash scripts/viec/so-anh.sh <thư mục phố> <id ảnh,...> <ra.jpg>`: ảnh thật bên trái, trong app bên phải, cùng vị trí và hướng.
- `node scripts/viec/dau-van.mjs <cổng> <ra.json> [cũ.json]`: dấu vân hình của mọi địa danh, khoảng 20 giây, cần server `scripts/viec/server.mjs`. Khi dọn mã: chạy trước, chạy sau, phải in "GIỐNG HỆT".
- `bash scripts/viec/deploy.sh "ghi chú"`: đưa `main` lên https://vungtau.app (Cloudflare Pages, dự án `vungtau`; địa chỉ cũ https://vungtau.pages.dev vẫn chạy) và kiểm tra trang thật.

## Quy trình một lần đưa lên trang
1. Làm ở nhánh và worktree riêng, `node_modules` là liên kết tới repo chính.
2. `rebuild.sh` hai lần, lần hai không được đổi gì. So ảnh bằng mắt, sửa chỗ chưa giống.
3. `VUNGTAU_DATA=... npm run check` phải in "ĐẠT: đưa lên trang được".
4. `git merge --ff-only` vào `main`, chạy `deploy.sh`, cập nhật `KEHOACH.md` và `TIEPTUC.md`.
