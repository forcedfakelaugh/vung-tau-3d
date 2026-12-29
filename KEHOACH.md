# Kế hoạch Vũng Tàu 3D

Mục tiêu: người Vũng Tàu, nhất là người đi xa, chạy xe qua thành phố và nhận ra phố mình, nhà mình.
Cập nhật lần đầu: 25/12/2026. Việc xong thì đánh dấu. Mã commit cũ trong tệp này thuộc lịch sử trước khi mở mã nguồn, không còn tra được.

## Nguyên tắc
1. **Thật trước, đẹp sau.** Có ảnh hoặc dữ liệu thì theo đúng; phải đoán thì ghi là đoán.
2. **Đo bằng ảnh thật.** Mỗi đường được so với ảnh chụp cùng vị trí, cùng hướng, trước và sau khi sửa.
3. **Máy cơ bản là chuẩn.** Mức Nhẹ phải mượt trên laptop card tích hợp và điện thoại rẻ; không lấy M5 Pro làm thước đo.
4. **Đường đông người đi làm trước**, hẻm làm sau.
5. Ảnh Mapillary chỉ để tham khảo và đo, không dán lên nhà. Không dùng Google Maps, Street View để dựng hình.

## Cách làm: từng tuyến đường một
Mỗi tuyến đi đủ năm bước, không nhảy bước:
1. **Ảnh**: gom ảnh thật, chọn điểm so ảnh cách nhau khoảng 200 m.
2. **Mốc**: bệnh viện, trường, chợ, chùa, nhà thờ, bưu điện, cây xăng, góc ngã tư mà người ta dùng để chỉ đường.
3. **Mặt tiền**: số tầng, màu, mái, biển hiệu đọc từ ảnh.
4. **Cây và lề**: hàng cây, vỉa hè, dải phân cách, cột đèn, khoảng đất sau lề.
5. **So ảnh**: chạy xe qua, đặt ảnh thật cạnh hình trong trang; chỗ chưa nhận ra thì sửa.

Một tuyến **xong** khi mọi điểm so ảnh đều nhận ra được, và mức Nhẹ không vượt giới hạn máy yếu. Chỗ không có ảnh ghi "chờ ảnh", không đoán cho đủ.
Mỗi lúc mở tối đa ba tuyến, mỗi tuyến một người làm. Lỗi người dùng báo được sửa trước. Ý tưởng mới vào danh sách chờ.

## Bảng theo dõi
Điểm đạt: số điểm nhận ra được trên tổng số điểm so ảnh. "Có một phần" là việc làm từ trước, chưa kiểm theo cách này.

| Thứ tự | Tuyến | Mốc | Mặt tiền | Cây và lề | Điểm đạt | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Lê Hồng Phong | xong vòng ba | xong | xong vòng ba | 13/16 | góc Lê Lợi, cổng cà phê, chữ PV OIL nhỏ |
| 2 | Nguyễn An Ninh | xong vòng ba | có một phần | xong | 7/8 | điểm 6; điểm 4 có lúc 206 lệnh vẽ khi đông xe |
| 3 | 3 Tháng 2 | xong vòng bốn | xong | xong vòng bốn | 13/19 | điểm 7 cây che cột cao thế; điểm 5 bách tán còn thưa và thấp hơn ảnh; cây dải giữa tròn hơn thật |
| 4 | Trương Công Định | xong | xong | xong vòng hai | 13/17 | còn điểm 2, 3, 14, và 13 (cần ảnh khác); điểm 3, 4, 13, 15 vẫn nặng ở mức Nhẹ |
| 5 | Thùy Vân | xong vòng hai | xong vòng một | xong vòng hai | 12/17 | còn điểm 5, 7, 9, 10: cụm tháp phía bắc còn nhạt; s 2060–3150 chưa có ảnh |
| 6 | Lê Lợi | xong vòng ba | xong vòng ba | xong vòng ba | 15/21 | biển ngân hàng s 2620 chưa đọc; biển An Khang phủ qua hai căn |
| 7 | Trần Hưng Đạo | xong vòng một | xong vòng một | xong vòng một | 12/16 | chờ ảnh đoạn 0–165 m và 715–1120 m từ đầu bắc; JOY, Chảnh House, dãy gần BỌT còn yếu |
| 8 | Quang Trung | xong vòng hai | xong vòng hai | xong vòng hai | 9/13 | cây bách tán dải giữa mảnh hơn ảnh; điểm 1 cây che màn hình |
| 9 | Ba Cu | xong vòng hai | xong vòng hai | xong vòng hai | 12/17 | chờ ảnh đoạn s 476 đến 1200 |
| 10 | Thống Nhất | xong vòng hai | xong vòng hai | xong vòng hai | 21/31 | cổng trường ở điểm 8 chưa rõ; dãy s 1640 (21) khác nhịp nhà |
| 11 | Bình Giã | xong vòng ba | xong vòng ba | xong vòng ba | 17/29 | ảnh chỉ có một chuyến (31/1/2025); còn lại là nhà thường, dừng ở đây |
| 12 | Võ Thị Sáu | xong vòng hai | xong vòng hai | xong vòng hai | 9/12 | bờ hồ Bàu Trũng, dãy quán mái bạt s 235, tên tháp hồng |
| 13 | Hoàng Hoa Thám | xong vòng hai | xong vòng hai | xong vòng hai | 11/16 | chân tháp hồng điểm 7, nhà trắng điểm 4, dãy khách sạn điểm 15; logo DAVI, LUG, I-COOL |
| 14 | Phan Chu Trinh | xong vòng hai | xong vòng hai | xong vòng hai | 8/15 | s 0 đến 1262 chỉ có ảnh đêm nên màu ban ngày là đoán; năm quán bar chưa đọc rõ chữ |
| 15 | Hạ Long | xong vòng ba | xong vòng ba | xong vòng ba | 11/19 | chấm lại 29/12/2026 (agy chấm khắt khe hơn: 4/19); còn biển TU VIỆN VẠN LIÊN và rào Léman (11), chữ đỏ HỦ TIẾU MỰC trên nóc và khối đen trắng bên phải (4), dãy quán dưới tán cây (10), taluy điểm 6 chưa khớp, phi lao điểm 14 còn thấp và tròn |
| 16 | Trần Phú | xong vòng ba | xong vòng ba | xong vòng ba | 26/41 | chấm lại 29/12/2026 (agy chấm khắt khe hơn: 13/41); còn nhà trắng và trụ đỏ đầu hẻm (10), cổng có bảng đá (36), nhà điểm 11, 12, 27, 33 |
| 17 | 30 Tháng 4 | xong vòng hai | xong vòng hai | xong vòng hai | 27/65 | tán cây me lá còn to và sẫm hơn ảnh; Mắt Kính ở điểm 41 lệch vài mét; Cherry Pijama che Ly Ly (46); nhà xám điểm 26, 59 |
| 18 | Nam Kỳ Khởi Nghĩa | chờ ảnh | chờ ảnh | đoán | chưa có ảnh | chờ ảnh |
| 19 | Phạm Hồng Thái | xong vòng ba | xong vòng ba | xong vòng ba | 10/14 | biển Như Nguyễn còn khuất, MILANO COFFEE chưa dùng logo thật |

Việc chạy ngang các tuyến: mốc chỉ đường hằng ngày (trường, chợ, bệnh viện, bưu điện, nhà thờ, chùa, công an phường, cây xăng), đang làm.

Chờ ảnh: Đồ Chiểu, Hoàng Văn Thụ, Phan Đăng Lưu, Nguyễn Thái Học, Lý Thường Kiệt, Bàu Sen.

## Danh sách chờ
Việc không thuộc riêng một tuyến, giữ nguyên từ kế hoạch cũ.
- [x] Mở mã nguồn trên GitHub: giấy phép, hướng dẫn đóng góp, mẫu báo sai.
- [ ] Chuyển ảnh và số đo Mapillary (3,7 GB) từ thư mục tạm sang chỗ lưu lâu dài, ngoài Git.
- [ ] Đường đã đổi sau ngày chụp ảnh, theo báo chí, cần kiểm lại tại chỗ: Lê Hồng Phong nối dài bỏ dải phân cách (11/2026), mở rộng 3 Tháng 2 (từ 03/2026), hầm đi bộ Thùy Vân
- [ ] Thử trên máy thật: một iPhone cũ, một Android rẻ, một laptop văn phòng
- [ ] Các địa danh còn thiếu, xếp theo số người đi qua mỗi ngày (xong 25/12/2026: Ngã năm, Giếng Nước, cổng sân bay, Ẹo Ông Từ, The Sóng, Vietsovpetro, Petro Tower, bảo tàng, Gateway, bệnh viện, cổng Cao đẳng Kỹ thuật Công nghệ, đầu hẻm chợ Xóm Lưới, THPT Vũng Tàu, cổng Hồ Mây; còn: phố Đồ Chiểu và Bàu Sen chưa có ảnh dùng được, khu vui chơi Hồ Mây trên núi)
- [ ] Nhà cao tầng còn lại: 43 tòa chưa có ảnh rõ, sáu khối chiều cao đáng ngờ
- [ ] Nhà xây sau giữa năm 2023, nhiều nhất ở ven biển Chí Linh, gồm Blanca City và Sun World (khai trương 02/2026)
- [ ] Đường nhánh và khu dân cư có ảnh (hiện 31,5% chiều dài đường có ảnh gần đó)
- [ ] Hẻm chưa có ảnh: theo kiểu nhà của khu lân cận, ghi là đoán
- [x] Hòn Bà lúc thủy triều xuống ra được (28/12/2026, `src/tide.js`, `src/reef.js`)
- [ ] Quán ăn, xe đẩy, chợ đông theo giờ; thuyền thúng, ghe cá ở Bến Đá
- [x] Âm thanh: sóng, xe máy, còi, chuông nhà thờ (`src/sound.js`)
- [ ] Âm thanh: tiếng chợ (cần bản thu thật có giấy phép)
- [ ] Mưa, mùa gió, lễ Tết, Lễ hội Nghinh Ông
- [ ] Nút "Chỗ này chưa đúng": gửi vị trí, hướng nhìn và một câu góp ý
- [ ] Gửi ảnh nhà mình, phố mình, có duyệt trước khi dùng
- [ ] Tìm theo số nhà
- [ ] Chọn năm để xem phố ngày xưa, nếu người dân góp đủ ảnh cũ

## Đã xong
- [x] Giao diện gọn lại: danh sách "Chọn nơi", thanh lái ngắn, nhãn không chồng và không xuyên núi, nguồn dữ liệu thu gọn.
- [x] Biển chuỗi: xem 98 biển, sửa 19 biển bị che hoặc logo nhỏ. Còn yếu: Cà phê Ông Già, Phúc Long Lê Hồng Phong, WiN Lê Lợi; bỏ Trung Nguyên Trương Công Định vì ảnh không đọc được chữ.
- [x] Hoàng Hoa Thám vòng hai: dãy ốc 34, Bách hóa Tuấn Ngọc, Phở Huỳnh Anh, Trung tâm Văn hóa, Ngọc Diễm, Gia An, chân Melody.
- [x] Thống Nhất vòng hai: nhà cũ và tường cũ, chòi gác, dãy cầm đồ, Bún quậy Phú Quốc, Highlands ở Kim Minh Hotel. Bỏ băng rôn chăng ngang đường toàn thành phố vì không có trong ảnh.
- [x] Lê Lợi vòng ba: Cúc Bến Đình, Long Châu, Nghĩa Huê, Vietcombank. Phạm Hồng Thái vòng ba: an trung, Bình Minh, Ngọc Tuyết, thân cây sẫm. Bình Giã vòng ba: New Way Billiards, 24H.
- [x] Logo thật cho 12 hãng: Chợ Lớn, Eximbank, OceanBank, Vietnam Airlines, MB, Saigonbank, Guardian, Hasaki, An Khang, Milano, TH true mart, Vua Nệm; Saigontourist ở Trần Hưng Đạo (trước nhầm là Saigonbank)
- [x] Quang Trung vòng hai: màn LED, năm cột đèn pha, ki-ốt gỗ, phi lao, rào DoubleTree. Hạ Long vòng hai: quầy vé Cầu Đá, phi lao so le, cây phủ chân vách.
- [x] 30 Tháng 4 vòng hai: Tứ Hải bo tròn, tháp kính xanh, cẩu và đèn cảng, PTSC Marine, Castrol, An Khang, Phong Vũ, Apollo, cổng mái ngói, nhà nghỉ Thành Công, biển thu về cỡ thật.
- [x] Ba Cu vòng hai: nhà cổ góc Lê Lợi, khách sạn trắng, logo adidas, Anh Tuấn, Đường Sách, Kem Tràng Tiền.
- [x] Võ Thị Sáu vòng hai: tháp tròn hồng, Pink Billiards, Cô Tư, Cao Su Hotel, cổng ngói, đảo cây tùng; bỏ VILLA AMY, SEA HOUSE không có ảnh
- [x] Chỗ chụp hình: hẻm 107 Trần Phú, Cổng Trời và bãi cỏ Mũi Nghinh Phong, có người chụp hình đứng sẵn
- [x] Trần Phú vòng hai: FamilyMart, Kim Phát, vòm Bãi Dâu, Sea & Sun, Cây Dừa, cổng gỗ, tường đá, trường Hòa Bình, nhà tháp ngói, Lâm Đường, vựa hải sản
- [x] Bình Giã vòng hai: Minh Đăng, WinMart+ góc bo, Bún đậu Hà Bắc, Hải Vy, quán 79, Gỗ Phương Nam, cổng ngói, Hẻm 145
- [x] Phan Chu Trinh vòng hai: 3H Grand, trụ sở khu phố, The Coast, Novena, hàng cây ra biển, chỗ Momma Roza's và Chiic House
- [x] Phạm Hồng Thái vòng hai: antrung.vn, nhà ban công vòm, song rào xanh giáo xứ Tân Châu, dãy cửa cuốn, Hạnh Linh, Bánh canh 158 về phía tây hẻm
- [x] 3 Tháng 2 vòng bốn: đồi đài liệt sĩ với bách tán, nhà tôn và tường cũ, biển chiều cao an toàn, La Vida, đất trống
- [x] Lê Lợi vòng hai: rào và vòm Vietsovpetro, SCB, Vietcombank, WinMart+, Bún riêu cua 86, Cây Xoài, THE ONE, Phố 29, Baseafood, nhà gạch Petro Tower
- [x] Thùy Vân vòng hai: tháp Mepros kính cong, số 98, chà là thân cao, bớt xe đậu, tháp xa phía bắc, nhà mái ngói, nhà chờ xe buýt
- [x] Phạm Hồng Thái vòng một: giáo xứ Tân Châu, đền Quan Thánh, Everest, SeABank, trường góc Lê Lợi, công an, J&T, DENSO, mầm non, tường phía nam, mặt tiền và cây cả tuyến
- [x] Nhìn từ trên cao: kéo để dời, cuộn quanh con trỏ, bấm để xuống chạy xe
- [x] Ngã tư Giếng Nước: dãy tiệm, biển MaxKleen, giàn chỉ đường, đèn, làn đường và hàng cây theo 12 ảnh 6/2025; phía Nguyễn An Ninh chưa có ảnh
- [x] Logo thật trên các mốc dựng riêng
- [x] Logo thật các chuỗi: 110 mặt tiền, đúng vị trí và cỡ theo ảnh; 30 Tháng 4 thêm 111 mặt tiền
- [x] Trương Công Định vòng một: 15 mốc mới, 256 biển, cây và mặt tiền theo ảnh
- [x] Thùy Vân vòng một: cầu bộ hành Imperial, vách Núi Nhỏ và dãy nhà trắng, Vũng Tàu Pearl, Sơn Thịnh, hàng chà là và bàng
- [x] Lê Lợi vòng một: PV GAS, CLB Thể thao, Vũng Tàu Center, THCS Duy Tân, Vietcombank, PVOIL, Baseafood, Petro Tower, 17 biển quán
- [x] 30 Tháng 4 vòng một: tường và cổng cảng Vietsovpetro, Agribank, Volkswagen, PTSC Marine, An Khang, Phong Vũ, Long Châu, Biên phòng, cầu trắng đỏ, hàng me tới x 8100
- [x] Bình Giã vòng một: tim đường dời 6 m về tây theo ảnh, Long Châu, WinMart+, Kiddie Town, Minh Đăng, Bánh khọt 18, quán nhậu 79
- [x] Võ Thị Sáu vòng một: khách sạn Cao Su, Lê Ki Ma, 88 Hải sản, tường OSC, showroom UPC, lẩu cá đuối, bờ hồ Bàu Trũng
- [x] Hoàng Hoa Thám vòng một: Cô Ba, Út Mười, Petrolimex, The Ship và ACB, Tuk Tuk, Thế Giới Di Động, Aroma, Mặt trận, BOT Garden, I-COOL
- [x] Phan Chu Trinh vòng một: Good Morning Vietnam, Green LP, GLORY 37, Bình An, SUN HILL, Vui, De SAM, Đức Hòa, Camy
- [x] Hạ Long vòng một: Trạm Hoa Tiêu, Hủ Tiếu Mực tròn, thông và chà là hai bên, vách núi lùi khỏi lòng đường
- [x] Trần Phú vòng một: Cao đẳng Dầu khí, nhà mái ngói, Mermaid, Viettel, Đại Dương, bỏ nhà đoán ở đoạn ven biển và ven núi
- [x] Thống Nhất vòng một: UBND Phường 1, vườn bia và pickleball số 50, Bida Venus, RUỘNG, Lẩu bò 69, Lẩu 102, Bia hơi Hà Nội, Ốc Sơn Béo, Mây, MỘC, Thanh Trà, The Cozy
- [x] Ba Cu vòng một: Skechers, adidas, DOJI, FPT, CANIFA, chùa Vạn Phước, trường Nguyễn Thái Học, Vietnam Airlines, KOI Thé, Đường Sách; đoạn giữa (s 476-1200) chờ ảnh
- [x] Trần Hưng Đạo vòng một: Petro House, Chợ hải sản, kính Sỹ Hoàng, Circle K, Vietnam Airlines, Phúc Long, BIDV, Eximbank, OceanBank, Vietcombank, Điện lực, THCS Châu Thành
- [x] Quang Trung vòng một: công viên Tam Giác, Đường Sách, nhà Pháp góc Ba Cu, Nhà Thiếu Nhi tỉnh, rào DoubleTree, hàng bách tán, đèn cầu
- [x] Nhà cao từ 35 m: bảng 103 tòa (`../vung-tau-3d-data/tuyen/caotang/BANG.md`), 51 tòa dựng riêng; mới có DIC, tòa thuế, Melody, OSC Land, Phoenix, Thùy Tiên, Mermaid, P&T Hotel, Bình Giã Residence
- [x] 3 Tháng 2 vòng ba: Gia Cát, phòng khám Thiên Nam, Seaview và tháp hồng, tường Gateway, La Vida, Petrolimex 121, cột cao thế, cây non
- [x] Trương Công Định vòng hai: Tịnh Khúc Vàng, số 661, góc 779, Phòng Giáo dục, Win Billiard, BHXH, 78A, bốt Bãi Trước
- [x] Lê Hồng Phong vòng ba: Vua Nệm, Nhà hàng Của Bé, Dunlopillo, Tạp hóa Ngân, Karaoke Chiến, Việt Thắng, chân tháp phía biển
- [x] Nguyễn An Ninh vòng ba: Trà Cung Đình, Vũng Tàu Coffee & Tea, Hoàng Sinh, Garage Thái, Điện máy Chợ Lớn, cổng khu thể thao
- [x] Lê Hồng Phong vòng hai: cau, thông và bách tán ở dải giữa, cây xăng PV OIL, góc Lê Lợi
- [x] 12 mốc thường ngày: bốn cây xăng, trường Thắng Tam, Huỳnh Khương Ninh, Lý Tự Trọng, Hòa Bình, Trạm Y tế Phường 1, cổng Chùa Phổ Diệu và Hưng Thắng Tự, Miếu Bà Cát Lở
- [x] 3 Tháng 2 vòng hai: hàng cây lề ngoài, bụi rậm, hàng rào song sắt, vạch giảm tốc
- [x] Lê Hồng Phong vòng một: ngã tư Vũng Tàu Plaza, các tòa đầu biển, bãi xe khu 5 tầng, số 229, Forny, Ngọc Huệ, Giấc mơ sữa
- [x] Lê Lợi và Nguyễn Văn Trỗi: thêm 35 mặt tiền đọc từ ảnh (nhà còn lại bị cây che hoặc chỉ có ảnh đêm)
- [x] 3 Tháng 2 vòng một: cây dải giữa và lề, rừng ven đường, 24 đoạn tường rào
- [x] 3 Tháng 2: thêm 110 mặt tiền đọc từ ảnh; biển từ bản đồ không đè biển đọc từ ảnh nữa
- [x] Nguyễn An Ninh vòng hai: 77 cây trên dải phân cách, tán phía sân golf, bồn hoa vòng xoay, bớt xe đậu (`e890d57`)
- [x] Cây ven đường to, rậm và sẫm hơn theo ảnh thật (`b877bab`, 26/12/2026)
- [x] Bản đồ vẽ sẵn nền, chỉ vẽ đường trong khung nhìn (`430da4f`)
- [x] 96 mặt tiền ở Nguyễn An Ninh, Trần Hưng Đạo, Lương Thế Vinh (`2bb39b6`)
- [x] Quảng trường Trưng Vương dựng lại theo ảnh (28/12/2026); nhà hai bên Trưng Trắc, Trưng Nhị chưa làm
- [x] Mốc trong phố: cổng đình Thắng Nhì, vòm hoa Trần Hưng Đạo, trụ điện 30 Tháng 4, Viện kiểm sát, SCB, FPT Shop, Trí Hải, Kim Minh, góc CellphoneS và Biti's (`93732ad`)
- [x] Mốc ven biển: tháp DoubleTree, rào thủy cung, cổng Bạch Dinh, vòm trắng Tao Phùng, Love Beach, Oasis Sea (`93732ad`)
- [x] Nguyễn An Ninh vòng một: trụ sở phường Tam Thắng, tường sân golf Paradise (`fd3f4df`)
- [x] Đưa các công cụ kiểm tra đang ở thư mục tạm vào `scripts/check/`: lái trên điện thoại giả lập, đo máy yếu, so ảnh thật với game (`a3a7f1c`). Bản đồ chưa có bài kiểm tra riêng.
- [x] Một lệnh chạy toàn bộ kiểm tra trước khi đưa lên trang: `npm run check` (`a3a7f1c`).
- [x] Dựng lại dữ liệu bằng một lệnh, chạy lại không đổi kết quả: `scripts/rebuild.sh` (`a3a7f1c`).
- [x] Mẫu 12 loại cây đường phố (`2836de3`)
- [x] Mặt trời đúng hướng theo ngày và giờ (`4badb96`)
- [x] Hàng cây theo số đo từ ảnh của 21 phố; loài và cỡ là ước lượng, 19 thân đúng vị trí đo được
- [x] Dải phân cách, bó vỉa, vỉa hè, cột đèn, vạch kẻ của 20 đường (`42556d9`); Nam Kỳ Khởi Nghĩa không có ảnh, còn đoán
- [x] Trời, mây, nắng theo ảnh thật (`aaa2a69`)
- [x] Ba mức Nhẹ, Vừa, Đẹp và Tự động
- [x] Nút Ga, Phanh, trái, phải trên điện thoại (`2c93609`)
- [x] Mức Nhẹ khi đi xe: tối đa 200 lệnh vẽ, 700 nghìn tam giác, 250 MB bộ nhớ. Đo ở trung tâm: 172 lệnh, 638 nghìn, 213 MB (`15403c9`); khu đông nhà vẫn vượt: 866 nghìn, 272 MB
- [x] Tìm theo tên đường, hẻm, quán; gửi liên kết mở đúng chỗ
- [x] Xe chạy xuyên được hàng cỏ ở con lươn; cây, cột, rào sắt vẫn chặn

## Rủi ro
| Rủi ro | Cách giảm |
| --- | --- |
| Mất mã vì chỉ có một bản | Sao lưu, xem danh sách chờ |
| Càng giống thật càng nặng | Mỗi lần thêm phải đo ở mức Nhẹ; vượt mức thì bớt chỗ khác |
| Ảnh từ 2024 đến 2026 cũ dần | Ghi ngày ảnh cho từng nhà, cập nhật theo góp ý |
| Nhiều người và nhiều nhánh sửa cùng lúc | Mỗi việc một nhánh, gộp sớm, việc nhỏ |
