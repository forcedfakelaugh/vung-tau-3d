# Tài liệu kỹ thuật

Giới thiệu và cách chạy: [README](../README.md).

## Mở thẳng một góc nhìn

Trong mục Ven biển, chọn lái xe trên đường Quang Trung, Hạ Long hoặc Trần Phú, hoặc ngắm Bãi Dứa, Cổng Trời, Mũi Nghinh Phong và Bãi Dâu. Nhấn `T` để bật hoặc tắt toàn bộ người và xe trên đường. Nhấn `/` hoặc `?` để xem phím tắt.

Mở thẳng một góc nhìn: `/?place=1&time=18`. Bắt đầu trên xe máy: `/?place=5&ride=1`.
`place`: 0 toàn cảnh, 1 tượng Chúa Kitô, 2 hải đăng, 3 Bãi Trước, 4 Tháp Tam Thắng, 5 Bãi Sau, 6 Hòn Bà, 7 Bạch Dinh, 11 Khu 5 tầng. `time`: giờ, từ 0 đến 24.

## Chất lượng hình ảnh

Trước khi lên xe, chọn Nhẹ, Vừa hoặc Đẹp ở góc trên bên phải. Tự động ước lượng cấu hình lúc mở trang rồi chỉnh độ phân giải và mức chi tiết theo thời gian dựng hình. Trình duyệt lưu lựa chọn trên máy. Sau khi đổi mức, tải lại trang nếu muốn cấp phát lại bộ nhớ cho ảnh và mô hình theo mức mới.

Để thử riêng từng mức mà vẫn giữ lựa chọn đã lưu, thêm `quality=light`, `quality=middle` hoặc `quality=full` vào URL. Ví dụ `/?place=3&ride=1&quality=light` bắt đầu ở Bãi Trước với mức Nhẹ.

Các mức khác nhau ở đâu (số liệu nằm trong `LEVELS` ở `src/quality.js`):

- **Đẹp**: đủ bóng đổ, hậu kỳ, cây, xe và người.
- **Vừa**: không hậu kỳ, hai bản đồ bóng nhỏ hơn, ít xe, người và cây xa hơn, nhà chi tiết hiện gần hơn.
- **Nhẹ**: thêm ánh sáng, sương và mặt đường tính đơn giản, mặt nước không nhận bóng, ảnh cây và xe nhỏ bằng nửa, khối nhà xa thưa hơn. Nhà, bảng hiệu, hàng cây ven đường và địa danh vẫn còn.

Card đồ họa tích hợp (Intel UHD, Iris Xe, Radeon Graphics), iPhone, iPad và phần lớn điện thoại Android bắt đầu ở mức Nhẹ. Máy cảm ứng không tự lên mức cao hơn, và dựng người, xe sau khi thành phố đã hiện 4 giây, vì iOS đóng trang dùng nhiều bộ nhớ. Nếu lần trước trang bị đóng đột ngột, trong 7 ngày trang mở bản gọn: mức Nhẹ, chưa có người và xe. Khi khung hình chậm, trang giảm độ phân giải trước, rồi mới xuống mức; khi dư sức một lúc lâu thì đi ngược lại.

Cách đo: đừng dựa vào số khung hình trên máy mạnh, vì 60 hình/giây ở đó không nói lên điều gì. Tắt giới hạn khung hình của Chrome (`--disable-gpu-vsync --disable-frame-rate-limit`), làm chậm CPU 4 lần trong DevTools, đo thời gian GPU bằng `EXT_disjoint_timer_query_webgl2`, và đếm lệnh vẽ, tam giác. Ở góc nhìn từ trên cao phải di chuyển camera khi đo, vì cảnh đứng yên được vẽ thưa đi. Nên vẽ vài lần liền trong một khung khi đo mức Nhẹ: GPU tự giảm xung khi rảnh nên một khung lẻ cho số cao hơn thực tế. Kiểm tra phần tự chọn mức: `node --test scripts/test-quality.mjs`.

## Xem địa danh

Mở `/?site=lapen` để xem Lapen Center hoặc `/?site=coopmart&ride=1` để lên xe gần Co.opmart. Các điểm khác gồm `lam-son`, `tuong-dai-dau-khi`, `cho-ben-da`, `cang-ben-da` và `ao-ca`. Chiều cao và một số chi tiết mặt tiền được ước lượng theo ảnh.

## Khảo sát ảnh đường phố ngày 25/12/2026

Mapillary Graph API trả về 30.747 ID ảnh riêng biệt trong khung `data/raw/query.txt`, thuộc 83 chuỗi, gồm 8.229 ảnh toàn cảnh. Ảnh mới nhất chụp ngày 04/07/2026. Đây là khảo sát dữ liệu tham khảo. Trang 3D không tải ảnh hoặc token Mapillary.

Trên dữ liệu `data/raw/osm.json`, chia mỗi đoạn đường trong khung thành các phần dài tối đa 10 m. Cộng chiều dài của phần có trung điểm cách vị trí GPS của ít nhất một ảnh tối đa 25 m. Tổng cộng đạt 184,12 trên 585,18 km (31,5%). Phép đo tính riêng hai chiều nếu OSM vẽ hai đường và chỉ xét các loại `trunk`, `primary`, `secondary`, `tertiary`, `residential`, `unclassified`, `living_street`.

| Đường | Có ảnh gần đó | Có ảnh từ 2025 trở đi |
| --- | ---: | ---: |
| Quang Trung | 100% | 100% |
| Hạ Long | 100% | 100% |
| Phan Chu Trinh | 100% | 100% |
| Trần Phú | 100% | 27,7% |
| Thùy Vân | 70,7% | 70,7% |

Các tỷ lệ đã làm tròn. Vị trí GPS gần đường chưa đảm bảo ảnh nhìn rõ mặt tiền. Ảnh gần điểm đặt xe [Lapen](https://www.mapillary.com/app/?pKey=1038914361700342) nhất cách khoảng 11 m, còn ở Co.opmart là 235 m.

## Tìm phố và gửi chỗ này

Nhấn F hoặc nút Tìm phố, gõ tên đường, hẻm hay quán, có dấu hoặc không dấu, rồi chọn một dòng: xe dừng trên đường đó, bên phải, hoặc trước quán. Các đoạn của một đường là một kết quả; đường trùng tên ở xa nhau có thêm tên đường lớn gần đó. Tên quán lấy từ biển hiệu trên nhà nên có thể lệch vài nhà.

Nút Gửi chỗ này trong cùng bảng gửi hoặc chép một liên kết `?cho=…&time=…`, mở ra đúng vị trí, hướng nhìn và giờ. `cho` là `xe_` (mắt người lái) hoặc `sau_` (nhìn từ phía sau) kèm x, y, z, hướng xe, hướng nhìn, độ ngẩng; hoặc `bay_` kèm vị trí máy quay và điểm nhìn. Giá trị sai hoặc ngoài thành phố thì trang mở như thường.

`public/data/search.json` (tên quán, chỉ tải khi mở bảng tìm) do `node scripts/search_index.mjs` làm ra; `scripts/rebuild.sh` đã gồm bước này. Sau khi đổi biển hiệu hoặc nhà, chạy lại; `scripts/test-search.mjs` báo nếu quên.

## Bản đồ và đặt xe

Nhấn M, chọn Bản đồ hoặc chạm bản đồ nhỏ khi lái xe. Kéo để di chuyển, cuộn hoặc chụm hai ngón tay để thay đổi tỷ lệ. Chọn một con đường, xem hướng xe rồi nhấn Đặt xe tại đây. Có thể đổi hướng trên đường hai chiều. Nhấn Esc hoặc M để đóng và giữ vị trí cũ. Khoảng cách tới địa danh được tính theo đường thẳng.

## Âm thanh

Nút loa hoặc phím `N` để bật, tắt; trình duyệt nhớ lựa chọn. Trình duyệt chỉ cho phát tiếng sau lần bấm đầu tiên. Sóng là bản thu thật `public/sound/song-bien.mp3` (60 giây lặp liền, chỉ tải khi ở gần biển), lấy từ [Freesound 520246](https://freesound.org/s/520246/) của blaukreuz (bãi cát Boa Vista, Cabo Verde), giấy phép CC0; to nhỏ theo khoảng cách và hướng tới bờ. Máy xe và còi (6 giờ đến 21 giờ 30) cũng là bản thu thật, ghép trong `public/sound/xe.mp3`, đều CC0 trên Freesound: xe máy 773004 (Honda Monkey, máy nằm cùng dòng với Cub, Wave); ô tô 577503, phát chậm lại cho xe buýt và xe tải; còi 378351, 164625. Tiếng máy gắn vào từng xe trong 24 m, tối đa 5 xe gần nhất (3 trên máy cảm ứng), to nhỏ theo khoảng cách, lên giọng theo tốc độ; xe điện, xích lô thì im. Không tổng hợp nhiễu trắng vì nghe như tiếng xì. Các tiếng khác do `src/sound.js` tạo ngay trên máy: tiếng xe điện của người chơi, chuông nhà thờ Công giáo trong khoảng 420 m vào 4:30 đến 5:30, 11:45 đến 12:15 và 17:00 đến 18:15 theo giờ trên thanh trượt. Vị trí nhà thờ lấy từ OpenStreetMap; giờ chuông là ước lượng.

## Kiểm tra công viên Bãi Sau

Dùng `/?park=1&time=14` đến `/?park=32&time=14` để xem từng đoạn từ nam lên bắc. Tâm ảnh cách nhau 100 m tính dọc theo mép kè mô hình, kể cả khoảng ngang quảng trường. Góc nhìn có phần chồng lấn để kiểm tra các đoạn nối.

Mở `/?park=whale&time=19` để xem tượng Cá Ông và hồ phun nước. Thay `whale` bằng `south`, `village`, `loop`, `spiral`, `square`, `canopy`, `rocks` hoặc `north` để đi dọc tuyến từ Phan Chu Trinh đến Nguyễn An Ninh.

- Đường đi và nhóm bậc xuống biển phía nam dựa trên các lối OSM 612283141–151, 788089605, 788721502 và 790292860–875 trong `data/raw/osm.json`. Vị trí chuyển từ kè tường sang kè bậc là ước lượng. [Bản quy hoạch 1/500](https://quyhoach.xaydung.gov.vn/vn/quy-hoach/17196/do-an-dieu-chinh-quy-hoach-chi-tiet-ty-le-1-500-truc-duong-thuy-van--thanh-pho-vung-tau.aspx) mô tả phương án thiết kế. Phần nhìn thấy sau thi công được đối chiếu với [video VTV](https://vtv.vn/tp-ho-chi-minh-bien-vung-tau-lot-xac-chao-don-du-khach-dip-noel-va-nam-moi-2026-100251219161909687.htm), [ảnh VnExpress](https://vnexpress.net/cong-vien-bai-sau-vung-tau-5011883.html) và [ảnh chòi cứu hộ của Tuổi Trẻ](https://tuoitre.vn/quang-truong-tam-thang-o-bien-vung-tau-co-gi-dac-biet-dip-le-2-9-20250831122613172.htm).
- `src/parkLayout.js` nối hai đầu kè lúc tải cảnh, giữ mốc đo cũ của đường dạo. Bản đồ nhỏ được bù một dải địa hình ven biển phía đông từ đường bờ OSM. Dải bù chỉ áp dụng khi mép bản đồ còn cắt qua Bãi Sau.
- Đã dựng ngoại thất sáu trạm, hai sân 165 và 165A, tượng Cá Ông cao 8,8 m và 11 chòi cứu hộ. Vị trí chòi, trạm, cây, bố cục sân, đường dốc và các đoạn nối là ước lượng. Miệng thang chỉ mô phỏng phần nhìn từ ngoài. Chưa dựng nội thất ngầm hoặc đường hầm xuyên đường.
- Nguồn đối chiếu gồm [hồ sơ công viên, trang 11–13](https://dgts.moj.gov.vn/du-lieu-dau-gia-truc-tuyen/thong-bao-niem-yet/3381/tep/13571#page=11), [ảnh trạm dịch vụ](https://vnexpress.net/hinh-dang-cac-tram-dich-vu-cong-cong-o-bai-sau-vung-tau-4921127.html), [ảnh khánh thành](https://tuoitre.vn/plo/khanh-thanh-cong-vien-bien-hon-1000-ti-dong-o-vung-tau-109887425.htm) và [ảnh Cá Ông năm 2026](https://vnexpress.net/bieu-tuong-ca-ong-50-ty-dong-bai-sau-vung-tau-hoan-thien-5013394.html).

## Nhìn từ trên cao
Kéo để di chuyển: chỗ dưới con trỏ hay ngón tay đi theo tay. Cuộn hoặc chụm hai ngón để lại gần, ra xa quanh chỗ đó; càng gần máy càng nhìn chúc xuống. Bấm một tên hoặc bất cứ chỗ nào để bay xuống đường gần đó và chạy xe; để yên chuột thì hiện tên đường. Kéo chuột phải, hoặc giữ Ctrl hay Shift khi kéo, để xoay và nghiêng; trên điện thoại xoay hai ngón, hoặc đưa hai ngón cùng lên xuống để nghiêng. Phím mũi tên hoặc W A S D để di chuyển, + và - để lại gần, ra xa. Ra xa hết cỡ thì cả thành phố vẫn đầy khung hình, máy vẫn nhìn xuống. "Bay lên" khi đang chạy đưa máy lên khoảng 600 m, thấy cả khu phố, theo hướng đang chạy. Mã ở `src/aloft.js`.

## Đi xe
Bấm nút "Đi xe". Bấm tên địa điểm khi đang chạy để tới ngay đó.

| Phím | Tác dụng |
|---|---|
| W / S | ga / phanh, lùi (hoặc phím mũi tên) |
| A / D | lái trái / phải |
| Shift | chạy nhanh: 83 km/h thay vì 50 km/h |
| Kéo chuột | nhìn quanh |
| Q | nhìn lại sau |
| / hoặc ? | mở hoặc đóng bảng phím tắt |
| T | bật hoặc tắt người và xe, lưu lựa chọn trên trình duyệt |
| M | mở hoặc đóng bản đồ |
| F | tìm phố, chỗ quen; gửi chỗ này |
| V | đổi góc nhìn: từ mắt người lái hoặc từ phía sau |
| R | về đường gần nhất |
| Esc | bay lên |

Điện thoại: kéo nửa trái màn hình để ga và lái, nửa phải để nhìn quanh.

Xe bị chặn bởi nhà, cây, công trình và nước sâu; chưa bị chặn bởi lan can kính, đèn dạo, người và dù trên cát.

## Tiến độ
Kế hoạch dài hạn: [KEHOACH.md](../KEHOACH.md).

- [x] Khu đầu tiên, khoảng 4,6 x 4,2 km: địa hình, biển, đường, 12.984 nhà, cây, ngày và đêm
- [x] Chiều cao nhà đo từ vệ tinh
- [x] Tượng Chúa Kitô, hải đăng, Bạch Dinh, Hòn Bà dựng theo ảnh
- [x] Bãi Sau sau chỉnh trang 2025: Tháp Tam Thắng (143 trụ) và quảng trường, công viên ven biển, đường dạo đỏ, mái vỏ sò, sân trượt, bãi tắm
- [x] Đi xe máy quanh thành phố, có đồng hồ tốc độ và đèn pha
- [ ] Mở rộng: phần còn lại của Núi Lớn, Bãi Dâu, Bãi Sau về phía Chí Linh, kèm chia ô tải dần
- [ ] Thử lái trên điện thoại
- [x] Đưa lên [vungtau.app](https://vungtau.app/) (Cloudflare Pages)

Còn phải đoán: mặt sau các công trình, độ cao đồi Hòn Bà (khoảng 20 m), màu nhà, kiểu mái. Ở Bãi Sau: vị trí từng cây, đèn, ghế, dù; vị trí chính xác của đường dạo đỏ, sân trượt, giàn vòm trắng và mái lượn sóng (suy ra từ ảnh chụp trên cao). Chiều cao vệ tinh thường lệch khoảng 4 m so với 104 nhà có số liệu OSM.

## Khu 5 tầng
`src/khu5tang-plan.js`: 27 dãy nhà (đường viền từ OpenStreetMap), sân, cây; nhà chung nằm dưới các dãy này được bỏ theo vị trí, không theo số thứ tự. `khu5tang-worker.js` dựng hình khi người xem tới gần, `khu5tang-atlas.js` vẽ bề mặt bằng tay, `khu5tang.js` hiện và dọn trên trang.

Thấy trong ảnh:
- 5 tầng, mái đua với viền màu và dầm đỡ, lan can trắng, lồng sắt, cục nóng, gạch thông gió, hành lang phía sau, vạch trắng ở đầu hồi.
- Màu vàng và đỏ đô, xanh ngọc và xanh dương; A9 vàng nhạt và hồng. Tường tranh Nguyễn Thái Học, tường vòm trên đường Pasteur.
- Hai cổng (biển "Tiểu khu 2, số 25A Lê Hồng Phong"), biển cấm ba thứ tiếng, ki ốt số 2 Pasteur, tháp cầu trượt, hàng dầu, cọ bên A9.

Phỏng đoán:
- Màu các dãy không có ảnh, chiều cao một tầng (3,05 m), bồn nước, vị trí từng cửa sổ và cầu thang, nhà để xe, thứ tự các biển ki ốt, họa tiết tường tranh.
- Chợ Năm Tầng: không tìm được ảnh, chỉ có đường viền từ bản đồ; sạp, dù và biển chợ là tự nghĩ.

Ảnh chỉ để tham khảo: tadale.com, anchoivungtau.vn, congdoanpetrovietnam.vn, petrovietnam.petrotimes.vn.

## Kiểm tra trước khi đưa lên trang

    npm run check

Chạy các bài thử, đóng gói vào thư mục tạm, soát dữ liệu, rồi mở bản vừa đóng gói bằng Chrome ẩn. Mất dưới một phút; mã thoát 0 là đạt. Lệnh này không đăng gì và không sửa gì trong kho mã.

Cần Chrome và `playwright-core`, cài một lần ngoài kho mã: `npm install --prefix ../vung-tau-3d-data playwright-core`.

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `VUNGTAU_DATA` | thư mục ảnh và số đo | `../vung-tau-3d-data` |
| `PLAYWRIGHT` | thư mục chứa `playwright-core` | `VUNGTAU_DATA` |
| `CHROME` | đường dẫn tới Chrome | nơi cài thông thường |
| `CHECK_PORT` | cổng của bản thử | 5460 |

Chạy riêng từng phần trong `scripts/check/`, kèm địa chỉ trang (mặc định `http://localhost:5173`):

- `node scripts/check/errors.mjs URL`: lỗi trang, lỗi mạng. `phone.mjs`: lái trên điện thoại giả lập. `levels.mjs`: đổi mức hình ảnh mà không trống hình.
- `node scripts/check/cost.mjs URL [4] [1366x768] ['&quality=light']`: đo máy yếu, CPU chậm 4 lần. Giới hạn 200 lệnh vẽ và 700 nghìn tam giác khi đi xe ở trung tâm; thời gian chỉ để so trước và sau trên cùng một máy.
- `node scripts/check/data.mjs`: mặt tiền đọc bằng mắt có đủ trên trang, không nhà nào vẽ hai lần, `.binz` khớp `.bin`.
- `scripts/check/pairs.py` và `pairs.mjs`: cặp ảnh thật và game cùng chỗ, cùng hướng; cách dùng ở đầu `pairs.py`, cần `npm run dev`.
- `python3 scripts/mapillary.py near KINH_ĐỘ VĨ_ĐỘ` tìm ảnh quanh một điểm, `photo ID` tải ảnh về `VUNGTAU_DATA`. Token đọc từ `.env`, không in ra.

## Dữ liệu
- Vùng: 107.048–107.178 Đ, 10.318–10.425 B (khoảng 14,2 x 11,8 km), gốc toạ độ 107.083, 10.337. Muốn đổi vùng: sửa bbox ở `query.txt` và ba script `fetch_overture.py`, `fetch_heights.py`, `prepare.py`, cùng danh sách ô DEM trong `prepare.py`.
- Lấy dữ liệu thô vào `data/raw/`: `python3 scripts/fetch_osm.py` (truy vấn ở `query.txt`), `uv run --with duckdb python scripts/fetch_overture.py`, `uv run --with rasterio python scripts/fetch_heights.py`; độ cao đất là AWS Terrain Tiles z14 (`dem_14_x_y.png`).
- `scripts/prepare.py` gộp thành `public/data/`: `world.json` (lưới, đường, cầu, thảm phủ, bãi Sau), `height.bin` (Int16, mét = giá trị x `grid.scale`), `t/i_j.json` (nhà, tường rào và cây của ô 500 m), `far.bin` (khối nhà nhìn từ xa; cách xếp ghi trong script).
- Bề rộng đường (`scripts/widths.py`): theo `width`, `lanes`, `oneway` của OSM, rồi thu lại theo dải phân cách và mặt tiền nhà hai bên. Nhà nằm trên lòng đường bị cắt đến mép bó vỉa hoặc bỏ; các công trình lớn bị đụng tới được in ra khi chạy `prepare.py`. Đường qua nước mà OSM không ghi là cầu (`BANKS`) nằm trên bờ đất thấp.
- Dãy phố (`scripts/walls.py`, chạy cuối cùng trên toàn bộ danh sách nhà): xoay mặt tiền theo hướng đường và đưa về một hàng, cắt khối lớn thành từng căn nhà ống (rộng khoảng 4,5–6 m), nối hai nhà cạnh nhau thành tường chung khi khe hở nhỏ (dưới 5,2 m, từ 1,6 m trở lên phải bị chặn phía sau và ảnh vệ tinh thấy có mái). Khe nào có đường, hẻm hay nước đi qua, hoặc có thể là hẻm chưa có trên bản đồ, thì để nguyên. Giữ nguyên nhà có tên, công trình lớn, trường, chùa, nhà thờ, khu công nghiệp, quân sự. Chỗ còn trống trên phố đông nhà có tường rào và cổng (`yards` trong `t/i_j.json`: [x1, z1, x2, z2, 0 tường | 1 cổng]). Chỗ cắt khối, chênh một tầng giữa các căn, tường rào và cổng là ước đoán.
- Mặt cắt các phố lớn (`src/streets-real.js`): bề rộng, vạch kẻ, dải phân cách, vỉa hè, kiểu cột đèn đọc từ ảnh Mapillary 2024–2025, từng phố từng đoạn; Nam Kỳ Khởi Nghĩa không có ảnh nên là ước đoán. `node scripts/streets_real.mjs` ghi bảng này vào `world.json` và lùi vài mặt tiền lấn ra lòng đường (không quá 1,6 m, mục `trim`); chạy lại bao nhiêu lần cũng được.
- Chạy lại: `prepare.py` (chừng 4 phút, chỉ khi dữ liệu thô hoặc các bước của nó đổi), rồi `bash scripts/rebuild.sh` (nửa phút, cần `uv`): đặt tên, bề rộng đường, số tầng và mặt tiền theo ảnh, ngã tư, cây, khối nhà xa, nén. `prepare.py` cất bản gốc của chiều cao, tường rào, cây và đường vào `data/raw/prepared.json.gz`; `rebuild.sh` luôn bắt đầu từ bản đó, nên chạy bao nhiêu lần cũng ra cùng kết quả.
- Mặt tiền đọc bằng mắt: `data/raw/fronts_hand/<phố>.json` thắng dữ liệu đo tự động; `scripts/match_fronts.mjs` khớp từng căn vào nhà theo thứ tự mỗi phía phố, `scripts/open_yards.mjs` bỏ đoạn tường rào ước đoán đứng trước cửa tiệm, trên lòng đường, hoặc không dính vào nhà nào. Mặt tiền chưa tìm được nhà nằm trong `data/raw/fronts_unplaced.json`.
- Vỉa hè theo từng đường: `data/raw/paving.json` ghi kiểu gạch, màu, bó vỉa và ảnh đã đọc (`sure` thấp là đoán); `scripts/paving.mjs` gắn vào từng đoạn đường, `laid` trong `src/ground.js` vẽ.
- Cây đường phố: `scripts/fetch_street_trees.py`, `scripts/street_trees.py build WORK`, tuỳ chọn `scripts/street_photos.py` rồi `build` lại, ghi `data/raw/street_trees.json.gz` (vị trí, loại, cao, tán, nguồn, độ tin cậy). `scripts/street_trees.py tiles` đặt cây lên vỉa hè và dải phân cách, ghi `street` vào `t/i_j.json` (mỗi cây năm số: x, z từ góc ô, loại, cao, tán, tính bằng dm); chạy lại sau mỗi lần `prepare.py` hoặc khi bề rộng đường, lòng ngã tư đổi. Tán cây: Canopy Height Maps v2, Meta và World Resources Institute (CC BY 4.0).
- Hàng cây trên 21 đường có số đo riêng trong `data/raw/street_trees.json`. Bước cây và dáng tán ước theo ảnh mẫu, loài cây đoán theo dáng. Những chỗ không định vị được thân dùng đỉnh tán từ bản đồ. Bước `tiles` gọi `scripts/tree_access.mjs` để chừa lối ra vào. Trong mã loại cây, bốn bit thấp chọn mẫu cây, cộng 16 cho bồn tròn hoặc 32 cho gốc không xây bồn.
- Rừng trên núi ở mức Nhẹ và Vừa: `scripts/hill_canopy.py WORK` ghi `public/data/hills.binz` (25 kB), mỗi ô 20 m một cụm tán, lấy từ cây đã trồng trong các ô và bản đồ độ cao tán (`WORK/canopy.npz`). Chạy lại sau `prepare.py` hoặc khi cây trên núi thay đổi. `src/hills.js` vẽ các cụm bằng một lệnh, chỉ ở ô chưa tải cây riêng; mức Đẹp không dùng.
- Nhà bổ sung (`scripts/missing.py`, do `prepare.py` gọi): Overture bỏ sót rất nhiều nhà có thật nên bước này tìm lại và thêm vào, mỗi nhà có một loại bằng chứng. Hiện có 44.207 nhà bổ sung trên tổng số 114.856: 38.240 `google`, 4.141 `microsoft`, 2 `osm`, 1.770 `raster` và 54 `address`.
- Mã của nhà bổ sung trong `data/raw/building_ids.json.gz` có dạng `loại:kinh độ,vĩ độ`; `data/raw/missing.json.gz` ghi diện tích, chiều cao, mức hiện diện trên ảnh và điểm tin cậy của từng nhà. `google`, `microsoft`, `osm`: mặt bằng thật của nguồn đó, cắt bớt phần đã có nhà hoặc lòng đường, chỉ giữ khi ảnh 2,5D năm 2023 cũng thấy nhà. `raster` (ảnh 2,5D thấy nhà nhưng không nguồn nào có mặt bằng) và `address` (dấu vết yếu hơn, ở chỗ có cửa hàng mà không có nhà): **mặt bằng suy đoán**, tổng cộng 1.824 căn (nhà ống rộng 4–5,6 m xếp theo mặt đường, bề rộng lấy từ nhà thật gần đó); có nhà ở đó là có bằng chứng, còn ranh giới từng căn thì không.
- Dữ liệu cho bước này nằm ở `data/raw/extra/`: `python3 scripts/fetch_footprints.py` (Google Open Buildings v3 kể cả điểm thấp, Microsoft bản mới nhất, nhà và khu đất của OSM) và `uv run --with rasterio python scripts/fetch_presence.py` (Google 2,5D).
- Đo thử với 488 nhà do người vẽ trên OSM (giấu cả OSM lẫn dữ liệu cũ quanh đó): 79% số nhà tìm được nằm đúng trên nhà OSM (theo diện tích: `google` 90%, `microsoft` 81%), tìm lại được 75% số nhà. Số nhà thừa thực tế ít hơn vì OSM ở đó cũng chưa vẽ đủ.
- Chưa có: nhà xây sau giữa năm 2023. `scripts/fetch_sentinel.py` và `scripts/new_built.py` so ảnh Sentinel-2 mùa khô 2023 với 2026 và in ra các khu đã đổi (lớn nhất ở ven biển Chí Linh, quanh 107,134 Đ, 10,381 B), nhưng ở độ phân giải 10 m không phân biệt được nhà mới với đường mới nên không dùng để dựng nhà.
- Mã số nhà = `far["i_j"][0]` + thứ tự trong ô. `data/raw/building_ids.json.gz` có cùng thứ tự, cho mã Overture của từng nhà (hoặc mã nhà bổ sung, xem trên).
- Thảm phủ có thêm `mangrove` (rừng ngập mặn) và `paved` (đường băng, sân đỗ). Sông, kênh, hồ ở chỗ thấp được đào xuống dưới mực biển; hồ trên núi chỉ tô màu nước.
- Vị trí và hình dáng mặt bằng nhà là dữ liệu thật, trừ các căn `raster` và `address` ở trên. Chiều cao: 143 nhà theo số liệu khảo sát trong Overture/OSM, khoảng 84% đo từ vệ tinh (`scripts/fetch_heights.py`, Google Open Buildings 2.5D, 2023), 16% còn lại ước đoán. Màu sắc, kiểu mái và cây là ước đoán, trừ các mặt tiền đo từ ảnh (dưới đây).
- Bãi Sau: lối dạo, sân và mặt bằng tháp theo OpenStreetMap mới (`data/raw/baisau.json`, truy vấn ở `query_baisau.txt`); `src/seafront.js` ghép nền, `src/tamthang.js` và `src/beachpark.js` là mô hình.
- Biển hiệu các chuỗi: `data/raw/logos.json` ghi từng biển đọc từ ảnh (vị trí, cỡ, màu, loại), `scripts/logos.mjs` đặt lên tường nhà (`src/brand-fronts.json`), `src/brandSigns.js` vẽ. Tệp logo trong `public/logo` do `scripts/logo_art.py` làm từ Wikimedia Commons, Wikipedia và trang của chính hãng (Canifa, PNJ, CellphoneS, Điện Thoại Vui, Katinat); logo là nhãn hiệu của từng hãng, chỉ dùng để tả đúng phố thật. Hãng chưa có tệp logo thì hiện tên bằng chữ.
- Mặt tiền đo từ ảnh đường phố Mapillary (`data/raw/fronts.json.gz`, ghi theo toạ độ, hướng tường, mã ảnh, ngày chụp và độ chắc): 4.800 mặt tiền trên 3.705 căn nhà, có màu tường (3.888), kiểu tầng trệt (4.069), số tầng (2.169), có hay không có ban công (1.669), màu biển hiệu (245), màu cửa cuốn (393). Trang chỉ chứa số đo, không chứa ảnh.
  - Làm lại: xem đầu tệp `scripts/fronts.py` (`fronts_plan.mjs`, `fetch_fronts.py`, rồi các bước `pick`, `crops`, `paints`, `feel`, `learn`). Cần dòng `MAPILLARY...=` trong `.env`; ảnh để ngoài kho mã. Số tầng, tầng trệt và ban công do bộ phân loại nhỏ trên DINOv2 (chạy tại máy) đoán, học từ 672 mặt tiền đọc bằng mắt (`data/raw/fronts_seen.json`); chỗ đã đọc bằng mắt thì lấy theo mắt.
  - Độ đúng trên các mặt tiền để riêng, trước và sau: số tầng 21 và 27 trên 43, tầng trệt 6 và 17 trên 33, ban công 17 trên 33 và 24 trên 32, màu 14 và 13 trên 42. Ở nhóm thứ hai chỉ xét màu (đã dùng khi chỉnh cách đo): 21 và 28 trên 54. Nhà sơn màu rõ rệt vẫn hay bị đọc thành trắng.
  - Vị trí ảnh lệch tới khoảng một căn nhà, nên có mặt tiền mang vẻ của nhà bên cạnh. Mọi nhà không có trong tệp này vẫn mang màu, kiểu cửa, ban công và mái phỏng đoán; kiểu mái chưa đo ở đâu cả.
- Tên quán, cửa hàng, khách sạn, số nhà, tên đường là dữ liệu thật: `scripts/fetch_places.py` (Overture Places, OpenStreetMap; bỏ số điện thoại, email, liên kết) rồi `node scripts/match_places.mjs` đặt từng nơi lên đúng nhà và mặt tiền. Thêm `--test` để đo sai số: giấu số nhà đã biết rồi so chỗ đặt với chỗ thật. Nhà không có dữ liệu thì không có tên. Màu và kiểu chữ trên bảng hiệu là ước đoán.
- Cỡ bảng, độ vươn mái che và đồ trong tiệm là ước đoán theo ảnh: bảng rộng gần hết mặt tiền, trong tiệm tối và đầy. Với bảng hiệu đọc từ ảnh, hàm `insideOf` trong `src/facadeSigns.js` xét cụm từ có dấu, ưu tiên cụm dài. Tiệm không rõ nghề chỉ có bàn ghế. Quầy, kệ và hàng hóa vẽ theo từng nghề, dùng chung giữa các tiệm cùng loại.
- Công trình điểm nhấn dựng tay, đối chiếu với ảnh trên Wikimedia Commons và ảnh báo chí (VnExpress, VietNamNet, Pháp luật Việt Nam, MIA.vn) (không dùng ảnh làm texture).

## Mã phần đi xe
- `src/ride.js`: lái, góc nhìn, phím và cảm ứng. `src/bike.js`: xe, người lái, đồng hồ.
- `src/collide.js`: va chạm với nhà và cây. `src/solids.js`: mặt đứng và tường của công trình; công trình đặt qua `put()` trong `main.js` hoặc nằm trong `seafront.solids` tự có va chạm, trừ vật liệu trong suốt.

Nguồn: © OpenStreetMap contributors (ODbL), Overture Maps Foundation, Google Open Buildings và Open Buildings 2.5D Temporal (CC BY 4.0), Microsoft ML Buildings (ODbL), Terrain Tiles. Ảnh đường phố dùng để đo mặt tiền: Mapillary, CC BY-SA 4.0, của DriveWithHoang, lyduchuy, VPTD, sg_front_1, ff5722, hoangvietanh, pipizune, seb1204.
