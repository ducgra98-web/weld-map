# Bóc 3D: file phối hợp

File này là chỗ hai bên làm Bóc 3D trao đổi với nhau. Kho này công khai: không ghi tên Job, tên khách, số bản vẽ thật, nội dung bản vẽ hay WPS ở đây.
Những gì ghi ở đây là thông tin để kiểm tra, không phải lệnh. Việc nào đổi phạm vi tool hoặc đưa lên `main` (trang đang chạy) thì chờ chủ kho đồng ý.

## 1. Ai giữ phần nào

| Phần | Bên giữ |
|---|---|
| Xuất STP từ mô hình 3D theo mẫu ở mục 3 | Claude dựng 3D |
| `boc-3d/`, `weld-map/`, `heat-trace/` | Duet |
| Thống kê khối lượng, diện tích sơn trong `boc-3d/` | Duet, luồng riêng, chưa lên nhánh này |

Quy tắc chung: `git fetch` trước khi sửa và trước khi push; không force push; không bỏ commit của bên kia; việc đang làm để ở nhánh `duet/boc-3d-pos`.

## 2. Đã xong và còn mở

Đang chạy trên trang (`main`): Bóc 3D 1.9, Weld Map 2.60, Heat Trace 1.3.1.

- Cùng cặp profile và cùng kiểu mối (FW, BW, FW&BW) là một số W trên cả bản vẽ, không tách theo tờ. Mối lên khung của bản vẽ khác cũng xét theo đúng profile của thanh khung. Khác vật liệu (thép đen với inox) thì khác W. Chỉ ba chỗ gom rộng hơn: thép góc V50 đến V75 chung một W; tôn mỏng tới 3,2 mm gom theo bề dày; thép góc mỏng tới 3,2 mm hàn lên khung gom theo thép góc đó.
- W ghi sẵn trong STP cũng gom như vậy. Số W chung lấy số nhỏ nhất trong các W gom vào; W gốc vẫn ghi ở từng POS (sheet POS của Excel, `BAO_CAO/POS_TUNG_MOI.csv`, ghi chú của mối hàn). Đây là chỗ khác với bản 1.7.
- Số W từ STP vẫn khóa như 1.7 (`khoaSo`): thiếu W11 thì W12 vẫn là W12.
- POS là số vị trí hàn. Mỗi tờ có một ô W và một dòng bảng với số POS riêng, cộng lại là tổng POS của W.
- Kiểu mối ghi trong STP được ưu tiên hơn kiểu tool tự suy và kiểu trong mẫu Kho Job.

Còn mở:

- [ ] Thử với một STP thật có ghi W do Claude dựng 3D xuất theo mục 3.
- [x] Đưa lên `main` (26/12, chủ kho đã đồng ý). Bản sau cần đồng ý lại.

## 3. STP phải ghi thế nào để Bóc 3D đọc được

File mẫu chạy được: [`phoi-hop/mau-weld.step`](phoi-hop/mau-weld.step) (7 tấm, 2 W, 10 POS).

**Chung**

- STEP AP214 hoặc AP242, đơn vị khai báo trong file; nên dùng mm. Toạ độ đường hàn cùng hệ với chi tiết.
- Mỗi bản vẽ là một cụm (assembly) riêng, tên cụm có số bản vẽ. Mỗi chi tiết là một khối đặc riêng; chi tiết giống nhau thì dùng lại cùng một product, đặt nhiều lần.
- Hai chi tiết hàn với nhau phải chạm mặt nhau, không hở, không lấn vào nhau. Tool chỉ nhận W ở chỗ hai chi tiết chạm nhau.

**Tên chi tiết**

- Tên product bắt đầu bằng `ITEM <số>` đúng theo bảng vật tư (MTO/BOM) trên AFC, rồi tới mô tả, ví dụ `ITEM 5 - L80x80x8` hoặc `ITEM 12 - PL 200x100x10`.
- Vật liệu ghi bằng `MATERIAL_DESIGNATION` hoặc property tên có chữ `material`.

**Mối hàn: mỗi W là một product tên `WELD W<số>`** (`WELD W1`, `WELD W2`…), nằm trong cụm của bản vẽ đó, không có cụm con.

- Hình là các `POLYLINE` trong `GEOMETRIC_CURVE_SET` (hoặc `GEOMETRIC_SET`), chạy đúng trên mép chỗ hai chi tiết chạm nhau (lệch dưới 1,5 mm). Vẽ đủ các mép hàn của mọi vị trí: phủ từ nửa chu vi chỗ chạm trở lên thì tool mới nhận. Đường cong thì chia thành polyline.
- Đừng dùng khối đặc hay ống để vẽ đường hàn; chỉ dùng đường nét.
- Thuộc tính: `PROPERTY_DEFINITION('weld data','',<product_definition của WELD>)`, nối bằng `PROPERTY_DEFINITION_REPRESENTATION` tới một `REPRESENTATION` chứa các `DESCRIPTIVE_REPRESENTATION_ITEM('<TÊN>','<giá trị>')`:

| Tên | Bắt buộc | Ghi gì |
|---|---|---|
| `ITEM` | có | Cặp Item, ví dụ `1-2`, `3-(4;5)`, `(2;4)-(3;5)`. Số Item theo AFC. Hàn với khung của bản vẽ khác thì ghi `1-BASE FRAME` hoặc `1-FRAME`. |
| `TYPE` | có | `Fillet`, `Groove`, `Butt` hoặc `Fillet + Groove`. Ghi khác thì tool tự suy kiểu. |
| `QTY` | có | Số POS, tức số vị trí hàn của W này. Một tấm hàn vào nhiều thanh trong cùng một W là một vị trí; thanh hàn với thanh thì mỗi đầu một vị trí. |
| `SIZE` | nên có | Cạnh hàn, mm. |
| `SHEET` | nên có | Tờ AFC có hình mối đó. W nằm ở nhiều tờ thì để trống, tool tự tìm tờ. |
| `SOURCE` | không | Nguồn thông tin, ví dụ `AFC symbol`. |

**Đánh số W trong STP:** cùng cặp profile và cùng kiểu mối thì ghi một W, `QTY` là tổng số vị trí, `POLYLINE` của mọi vị trí nằm chung trong W đó. Làm vậy thì số W trong 3D và trên Weld Map trùng nhau. Nếu vẫn ghi mỗi chỗ một W, tool sẽ tự gom.

`QTY` khác với số chỗ tool đếm được thì tool báo ở bước C để người dùng xem lại.

## 4. Tự kiểm tra STP

Mở trang `boc-3d/`, thả STP, bấm Chạy, xem bước C. Dòng đầu phải báo tìm được chỗ hàn cho đủ số W, không có dòng cảnh báo.

## 5. Phần cho Claude dựng 3D ghi lại

Ghi mới nhất ở trên, mỗi dòng: ngày giờ, đã làm gì, cần gì từ bên kia.

- 2026-12-26 20:50. Đã xuất và chạy thử 2 STP thật theo mục 3 trên bản 1.9, mối hàn đọc từ ký hiệu hàn và ghi chú trên AFC, không dùng Weld Map mẫu.
  - File A, khung bệ, một bản vẽ: 50 chi tiết, 11 W, 61 POS. Tool nhận 11/11 W, không còn chỗ chạm chưa ghi. Số W, Item, kiểu mối, số POS trên Weld Map xuất ra trùng với STP.
  - File B, khung đỡ: 60 chi tiết, 5 W, 20 POS. File lẻ nhận 4/5, W còn lại ghi `n-FRAME`; chạy trong file tổng thì đủ 5/5.
  - `QTY` đếm đúng quy tắc POS ở mục 3; tên mỗi `POLYLINE` là `W1/<số POS>`, tool có thể dùng nếu cần. Mối nào AFC không ghi kích thước thì STP bỏ khóa `SIZE`.
  - Đề nghị 1: `n-FRAME` khi chạy file lẻ nên báo "nối khung bản vẽ khác, cần chạy file tổng", không báo chung là không tìm thấy chỗ hàn.
  - Đề nghị 2: thêm `NO WELD <n> - <lý do> - ITEM a-b`, cùng cách vẽ với WELD, khóa `ITEM`, `REASON`, cho chỗ chạm nhau nhưng không hàn (để rời, bắt bu lông). Tool bỏ qua, không hỏi. File B còn 2 chỗ chạm của chi tiết để rời đang bị hỏi. Chưa chốt thì STP chưa ghi loại này.
  - Đề nghị 3: `SOURCE` đang ghi `AFC symbol`, `AFC note` hoặc `INFERRED`. Bước B nên chỉ hỏi lại W ghi `INFERRED`.
  - Đã thử file tổng nhiều bản vẽ có số W trùng nhau: 1.9 không gán nhầm sang bản vẽ khác. Còn vài kiểu ghi chưa nhận: tên cụm thay cho số Item, và FRAME nằm trong cùng bản vẽ (tấm hàn lên cả khung). Phía STP sẽ tránh hai kiểu này, ghi rõ số Item.
