# Làm tiếp từ đây

Cập nhật 28/12/2026. Xong việc nào thì sửa file này trong cùng commit.

## Tình trạng
- Trang https://vungtau.app: xem `git log main`, bản đưa lên gần nhất gồm tuyến Phạm Hồng Thái vòng một và cách di chuyển mới khi nhìn từ trên cao (`src/aloft.js`).
- Logo các chuỗi đã rà toàn thành phố: 21 chi nhánh chờ ảnh (`../vung-tau-3d-data/logo/chua-ro.md`); chưa có tệp logo: Đông Á (nay là Vikki). Logo MB, Saigonbank có tệp nhưng chưa có chỗ dùng. Khó nhận ra ở 32 m: Canifa, Guardian, SeABank, FamilyMart, Mixue, Li-Ning, J&T.
- Bảy tuyến Bình Giã, Võ Thị Sáu, Hoàng Hoa Thám, Phan Chu Trinh, Hạ Long, Trần Phú, 30 Tháng 4 xong vòng một (27/12/2026). Vòng hai đã xong Thùy Vân, Lê Lợi, 3 Tháng 2, Phạm Hồng Thái, Bình Giã, Phan Chu Trinh, Võ Thị Sáu, Trần Phú, 30 Tháng 4, Ba Cu. Vòng hai các tuyến có ảnh đã xong hết. Đã sửa 19 biển chuỗi khó thấy; ảnh thẳng mặt cả 98 biển ở `../vung-tau-3d-data/tuyen/chuoi/`. Sau đó không làm thêm vòng cho cả tuyến: chỉ sửa địa danh, cửa hàng, cơ quan, logo sai hoặc thiếu theo một danh sách có điểm dừng. Đo mức Đầy đủ phải chờ 12 giây mỗi điểm, chờ ít hơn thì ô chưa tải hết và số sai. Codex chạy sandbox chỉ viết mã; người điều phối dựng lại, chụp, đo, commit. agy hết hạn mức tới tối 28/12/2026.
- Khi chạy xe, mốc biển và mốc trên núi cách quá 4,5 km (nhà nhỏ 2,5 km) không vẽ: `farOff` trong `src/leaner.js`. Từ trên cao vẫn vẽ đủ.
- Mốc nhỏ cạnh nhau: đặt `by` để dựng chung (`src/sites/together.js`). Sau khi gộp phải chụp lại ảnh, vì bài kiểm tra chung không thấy mốc bị mất.
- Các worktree `../vung-tau-3d-pht*` và `../vung-tau-3d-trencao` đã gộp hết.
- 28/12/2026: ô bản đồ lưu cache 30 phút (`public/_headers`), link chia sẻ có ảnh (`public/chia-se.jpg`), biển FamilyMart ở góc Thắng Nhì hết lỗi tên logo.
- 28/12/2026: nguyên nhân thật của lỗi "tải lại trang" (bắt được trong Chrome có chặn quảng cáo): Cloudflare chèn `static.cloudflareinsights.com` vào vungtau.app, bị chặn thì trang tưởng thiếu chương trình. Nay `index.html` chỉ tính tệp của chính trang; `liveerr.mjs` chặn mọi địa chỉ ngoài khi kiểm.
- 28/12/2026: lỗi phụ cùng chỗ, khi vừa đưa bản mới: tệp chưa có từng được trả `index.html` 200 và lưu cache 4 giờ. Nay có `public/404.html` nên trả 404 thật; trang tự tải lại tối đa 3 lần, bỏ qua cache (`again` trong `index.html`).
- 28/12/2026: hẻm 107 Trần Phú (`src/sites/hem107`) và người chụp hình cố định ở đó, ở Cổng Trời, ở bãi cỏ Nghinh Phong. Thêm chỗ chụp hình mới: khai `people` trong `plan.js` của địa danh (xem `src/sites/README.md`). Hẻm 107 mức Nhẹ thêm khoảng 10 lệnh vẽ và tới 9 % tam giác tại chỗ, quá mức cho phép mỗi lần nhưng còn dưới trần (89/200, 207/700 nghìn). Đoán: chiều cao, chiều sâu trong hẻm và mặt sau hai nhà. Chủ dự án nói còn vài chỗ chụp hình nữa, chưa kể tên.
- 28/12/2026: xe chạy xuyên được hàng cỏ ở con lươn (`src/streets-median.js`); thân cây, cột đèn, rào sắt, vòng xoay vẫn chặn.
- 28/12/2026: lúc tải hiện bản đồ tĩnh nhúng trong `index.html` (sinh bằng `scripts/load_map.mjs`, `rebuild.sh` tự chạy); đường lan đều từ mũi lên theo tiến độ thật, tia hải đăng quay (`reach` trong `index.html`, `lit` trong `src/main.js`); chỉ dùng transform nên không khựng khi máy bận.
- 28/12/2026: nước rút thì đá nổi lên, chạy xe ra Hòn Bà được. `src/tide.js` tính triều từ mặt trăng, mặt trời theo ngày thật và thanh Giờ (`?date=2027-01-22&time=8` để thử); ngưỡng `DRY` khớp theo lichnuoc.com, lệch khoảng 15 đến 30 phút. `src/reef.js` là bãi đá: mặt biển đứng yên, đá lên xuống. Đoán: bề ngang và hình dạng bãi đá, chưa so ảnh thật.
- 28/12/2026: xe đẩy bị cấm ở vỉa hè (chủ dự án nói), nên tủ kính, xe đẩy chỉ đứng sát cửa quán ăn, tỉ lệ 24 % đếm từ khoảng 58 mặt tiền (`CART` trong `src/pavement-sample.js`; trước là 62 %). Bỏ hẳn xe bánh mì, bánh khọt, cà phê, dừa trên vỉa hè, quảng trường và đường dạo biển (`src/people-places.js`); trên bãi cát còn giữ.
- 28/12/2026: cổng Hòn Bà dựng lại theo ảnh: mái thẳng, tên thật, câu đối, phượng chầu mặt trời; bỏ lồng đèn và nhà trắng phía sau (`src/honba.js`). Đoán: dấu của vài chữ trong câu đối, chữ cuối "THÀNH", kích thước.
- 28/12/2026: tường rào, cổng xếp do máy đoán lọt ra lòng đường (chủ dự án thấy ở góc Kim Minh): `clearRoads` trong `scripts/open_yards.mjs` gỡ 137 đoạn nằm trong hoặc cách mép đường dưới 0,6 m; tường chép từ ảnh giữ nguyên.
- 28/12/2026: không ai mặc áo mưa hay áo khoác (chủ dự án nói): người lái chính mặc áo thun, tay trần, bỏ găng da; xe trên đường và người đi bộ mặc áo ngắn tay, khẩu trang vẫn giữ (`src/vehicles-bikes.js`, `src/people-looks.js`, `src/bike.js`).
- 28/12/2026: góc nhìn từ sau xe (`src/ride.js`): kéo chuột thì máy quay vòng quanh xe, kéo phải nhìn sang phải, kéo xuống nhìn từ cao hơn; thả tay 1,6 giây mới về sau xe. Góc nhìn từ mắt giữ như cũ. Chưa thử trên điện thoại thật.
- 28/12/2026: quảng trường trước nhà thờ dựng lại theo ảnh 360° ngày 9/11/2024: hai đảo lát caro men theo dốc, viền đá đen thấp, đảo nam ngắn lại (cách sân nhà thờ khoảng 20 m), cây trong bồn tròn; vị trí cây và phía nam đảo bắc còn ước lượng. Diamond Star: 30 cửa sổ hông từng lơ lửng giữa đường, đã về đúng tường. Trưng Vương: gỡ 8 đoạn tường đoán ở ngã tư Trương Công Định.
- 28/12/2026: bấm vào đường khi nhìn từ trên cao thì máy quay lao một mạch tới chỗ bấm, không chúc thẳng xuống trước (`src/dive.js`; trước chúc tới 83 độ, nay khoảng 39). Đường rợp cây trên núi: máy quay lướt qua tán lá một thoáng. Chưa thử trên điện thoại thật.
- 28/12/2026: quảng trường Trưng Vương dựng lại theo ảnh Mapillary 3/8/2024 và ảnh Wikimedia Commons cũ hơn: cổng vòm có màn hình, quầy tròn, chữ nổi "VŨNG TÀU 2026" (chủ dự án chọn năm), bãi nhựa giữa hai đảo, bể dài với cột quả cầu hồng, cọ, hai cây lớn ở Trưng Nhị (`src/sites/trungvuong`). Đoán: vị trí và chiều cao dãy chữ, mặt bãi, cây ở giữa đảo trong. Còn lại: một gờ bó vỉa thừa trước vạch qua đường phía Trần Hưng Đạo; nhà hai bên Trưng Trắc, Trưng Nhị nhiều chỗ còn tường trống hoặc biển cũ.
- 29/12/2026: hàng cỏ cắt của địa danh (`T.hedge` trong `src/sites/tools.js`) cao tới 1,2 m thì xe chạy xuyên được, như ở con lươn; cao hơn vẫn chặn.
- 29/12/2026: dọn mã, hình không đổi (891 dấu vân giống hệt): bộ công cụ chép ở 11 địa danh gom về `tools.js`, `solids.js`, `seafront.js`, `boats.js` trong `src/sites`, và `src/builder.js`. Chưa làm: định dạng lại dòng dài bằng Prettier, thêm ESLint. `face` và vòng dựng nhà (`T.buildHouses`) cũng đã vào `tools.js`; `street.js` của Quang Trung tách thành `pines.js`, `median.js`, `furniture.js`.
- 29/12/2026: con lươn Quang Trung có hai bậc bó vỉa đỏ trắng như ảnh 9/11/2024 (`src/sites/quangtrung/street.js`): bậc ngoài do `src/ground.js` vẽ, bậc trong và dải bê tông do địa danh dựng, dừng lại cùng chỗ ở ngã tư. Thân bách tán để trần tới tầng cành đầu, bỏ khối xanh bọc thân.
- 29/12/2026: Hạ Long và Trần Phú vòng ba do Codex viết, đã so ảnh từng điểm (bụi thấp ven núi, ven kè dùng loài `bui` trong `garden` của địa danh). Mức Nhẹ ở 11 điểm: tam giác đổi tối đa 3 nghìn, lệnh vẽ thêm tối đa 3. Biển mới đã đối chiếu ảnh: Nhà thuốc tây Khỏe Đẹp, Cầm đồ Anh Đào, MobiFone. Kích thước nhà, độ lùi, tán cây là ước lượng.
- 29/12/2026: Hạ Long, san sân trước dãy quán cạnh BELLY (trạm 780 đến 912) và trạm 1985 đến 2080 ngang vỉa hè (`levelFronts`). Còn dốc: quán ở (-1057, 501), vì san thì hẻm phía sau thành vách.
- 29/12/2026: bỏ người gánh hàng rong đi lại trên đường, ngoài đời không có (chủ dự án nói). Thùng rác tự rải đã tắt mọi nơi, chỉ còn thùng dựng theo ảnh ở địa danh. Trụ cứu hỏa, tủ điện, bồn cây, ghế, một phần biển báo trong `src/props-place.js` vẫn tự rải, không theo ảnh.
- 29/12/2026: nhân vật chính có khung xương (`src/bike-pose.js`): dừng thì chống chân trái, nghiêng người và quay đầu theo cua, ngả theo ga và phanh, lưng áo phồng gió. Áo thun mỏng màu sáng, nón ba phần tư, có mắt mũi miệng (`src/bike.js`, `person` trong `src/vehicles-bikes.js`). Chưa làm: chọn nam hay nữ, màu áo, loại xe.
- 29/12/2026: Hạ Long điểm 6, 14, 15 (Codex viết) và Trần Phú điểm 6, 7 (Claude viết), chấm lại cả 60 điểm; ảnh ở `tuyen/halong/v3`, `tuyen/tranphu/v4`, bảng của agy ở `tuyen/cham-agy-29-12.md` (agy đọc nhầm Vạn Liên thành Viên Liên). Điểm 15 phải so từ `px, pz` trong `jobs.json`, vì `lan.py` dời máy sang làn bên kia. Mức Nhẹ: Trần Phú điểm 6 thêm khoảng 4 % tam giác (203 lên 212 nghìn), các điểm khác không tăng quá 3 %. Vị trí, cỡ cây và taluy là ước lượng. Sau đó thêm biển Tu Viện Vạn Liên và rào Léman (Hạ Long 11), chữ đỏ Hủ Tiếu Mực trên nóc (4), cổng bảng đá (Trần Phú 36; chữ trên bảng không đọc được nên để trơn). Dòng chữ nhỏ trên biển tu viện cũng không đọc được. Chỗ còn lại ghi ở hai dòng trong `KEHOACH.md`.

## Phạm Hồng Thái: còn lại sau vòng một
Tài liệu ở `../vung-tau-3d-data/tuyen/pht/`: `moc.md` danh sách mốc, `lech.md` sai số GPS. So ảnh dùng thư mục `khop/` (vị trí máy đã chỉnh), không dùng `photos.json` gốc.
- Cây me lớn gần s 610 đang tạm dùng muồng. Đoạn bắc s 540–549 bị rào che trong ảnh.
- Mặt đường còn sáng hơn ảnh; mẫu cây `sao` thân nhạt và nghiêng hơn thật.
- Đoán hoặc suy ra: số 6 trên biển trường mầm non, tên công an (từ OSM), chiều cao Everest và SeABank.
- Nhìn từ trên cao: chưa thử trên điện thoại và touchpad thật.
- Đo tải: số tam giác dao động tới hơn 10 % do xe cộ chạy ngẫu nhiên, nên đo nhiều lần trước khi kết luận.

## Việc còn lại sau tuyến này
- Theo bảng trong `KEHOACH.md`: các tuyến chưa chấm, rồi vòng hai những tuyến điểm còn thấp. Hai chỗ hơn 200 lệnh vẽ ở mức Nhẹ: 3 Tháng 2 điểm 11, Nguyễn An Ninh điểm 4 khi đông xe.
- Giếng Nước chưa có ảnh nhìn từ phía Nguyễn An Ninh. Khoảng 36 chi nhánh chuỗi chưa rõ và 165 chưa có ảnh.
- Logo cần xem lại: Pharmacity ở Trương Công Định lệch khoảng 11 m; Bách hóa XANH (810, −3189) có thể trùng.
- Lỗi nhỏ: đường gãy ở (127, 1515), gờ ở (−1067, 515). Trang từng hai lần treo im lặng ngay sau khi đưa lên; nguyên nhân thật chưa chứng minh, nhưng Cloudflare trả `index.html` 200 cho tệp chưa có thì ra đúng lỗi đó. Nay `src/fetch.js` thử lại, `index.html` hiện câu báo và nút tải lại. Trên Firefox (28/12/2026) câu "Tải lâu" từng che lỗi không mở được WebGL và hiện nhầm khi tab nằm nền: đã sửa trong `index.html`; chưa biết chắc máy chủ dự án gặp trường hợp nào.
- 28/12/2026: bãi biển có thêm vài người lớn mặc đồ bơi hai mảnh (`bikini` trong `src/people-body.js`, tỉ lệ ở `src/people-looks.js`).
- 28/12/2026: ô "Chọn nơi" và "Hình ảnh" dùng mũi tên riêng, cách mép phải 12 px (`index.html`); chưa thử trên Safari, iPhone thật.
- Âm thanh có từ 29/12/2026 (`src/sound.js`), còn thiếu tiếng chợ. Các nhánh cũ đã dọn hết (28/12/2026), chỉ còn `lich-su-cu` giữ lịch sử trước khi mở mã: không xóa, không push.

## Chờ chủ dự án quyết định
- Ảnh hoặc video các chỗ thiếu: Nguyễn Thái Học, Đồ Chiểu, Hoàng Văn Thụ, Phan Đăng Lưu, Bàu Sen, cổng THPT Vũng Tàu ban ngày, Phan Chu Trinh, Lý Thường Kiệt.
