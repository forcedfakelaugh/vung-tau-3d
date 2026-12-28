# Đóng góp cho Vũng Tàu 3D

Mục tiêu: người Vũng Tàu chạy xe qua là nhận ra ngay. Đúng và quen thuộc quan trọng hơn đẹp.

## Không cần biết lập trình
Mở một [issue](https://github.com/forcedfakelaugh/vung-tau-3d/issues/new/choose):
- **Báo sai**: tên đường, tên quán, quán đã đóng hoặc đổi, đặt nhầm chỗ.
- **Góp ảnh**: ảnh phố bạn tự chụp, nhất là những phố còn thiếu.

Để chỉ đúng chỗ: trong trang, bấm **Tìm phố** rồi **Gửi chỗ này**, dán liên kết vào issue.

Tên đường lấy từ OpenStreetMap. Bạn cũng có thể sửa thẳng ở https://www.openstreetmap.org; lần lấy dữ liệu sau sẽ có.

## Ảnh
- Chỉ gửi ảnh bạn tự chụp và đồng ý cho dùng để tham khảo. Không gửi ảnh từ Google Maps hay Street View.
- Tránh rõ mặt người và biển số xe. Issue là công khai, và ảnh điện thoại có thể kèm vị trí: tắt vị trí nếu bạn chụp gần nhà mình.
- Ảnh chỉ để xem và đo, không đưa vào repo và không dán lên nhà.

## Sửa mã hoặc dữ liệu
1. `npm install`, rồi `npm run dev`.
2. Sửa ở đâu:
   - Biển hiệu, màu nhà từng phố: `data/raw/fronts_hand/<phố>.json`
   - Biển của các chuỗi: `data/raw/logos.json`
   - Địa danh dựng riêng: `src/sites/<id>/`, cách làm ở [src/sites/README.md](src/sites/README.md)
   - Không sửa tay `public/data/` và `src/brand-fronts.json`: hai chỗ này do máy sinh ra.
3. Sửa dữ liệu thì chạy `bash scripts/rebuild.sh` (cần [`uv`](https://docs.astral.sh/uv/)) và commit cả phần sinh ra.
4. Chạy `node --test scripts/test-*.mjs` trước khi gửi.
5. Mở pull request, kèm ảnh chụp màn hình trước và sau, cùng ảnh thật hoặc nguồn để đối chiếu.

## Quy tắc
- Chỉ dựng những gì có thật; đọc không ra chữ thì để trống, không đoán.
- Không đưa người thật, số điện thoại, biển số xe thật, địa chỉ nhà riêng của ai vào.
- Trang phải chạy được trên máy yếu: mức Nhẹ dưới 200 lệnh vẽ và 700 nghìn tam giác.
- Phần bạn gửi theo cùng giấy phép của dự án: mã MIT, dữ liệu ODbL.

Kế hoạch và các phố còn thiếu: [KEHOACH.md](KEHOACH.md), [TIEPTUC.md](TIEPTUC.md). Hai tệp này có nhắc tới thư mục `../vung-tau-3d-data`: đó là kho ảnh tham khảo trên máy người dựng, không cần có để đóng góp.
