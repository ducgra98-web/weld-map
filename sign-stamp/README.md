# Sign & Stamp – Ký và đóng dấu bản vẽ PDF

Một file HTML duy nhất (`index.html`), mở trực tiếp bằng Chrome/Edge, không cần cài đặt, không cần mạng.
pdf.js 3.11.174 và pdf-lib 1.17.1 đã được nhúng sẵn trong file.

## Hướng dẫn nhanh
1. **+ Thêm chữ ký**: chọn PNG / JPG / PDF chữ ký → kéo chuột chọn vùng (file có nhiều chữ ký thì lưu từng cái) → đặt tên → *Lưu vào thư viện*. Ảnh scan / JPG: bật *Xóa nền trắng*.
2. Mục **Người ký**: tên (N.T.P.D, V.M.C, N.T.D), cột trong bảng Revision (BY / CHK'D / APPR) và chọn chữ ký cho từng người.
3. **📄 Mở PDF** → **Đề xuất trang này** hoặc **Tất cả trang**. Chữ ký đề xuất có viền cam: kiểm tra, chỉnh, rồi bấm **✔ Xác nhận**.
4. Không nhận diện được thì kéo chữ ký từ thư viện thả vào bản vẽ (Manual Placement).
5. Dấu APPROVED: nhập DATE, JOB NO. → **Đóng dấu (vector)…** → xác nhận → kéo đến vị trí. Hoặc dùng ảnh dấu có sẵn.
6. **👁 Preview** → **⬇ Export PDF** / **⬇ PNG**. **💾 Lưu dự án** để mở lại và chỉnh sửa sau.

## Ghi chú kỹ thuật
- Export PDF chỉ **thêm** nội dung mới vào trang (ảnh chữ ký dạng XObject, dấu dạng vector). Nội dung gốc của trang được bọc trong q/Q và giữ nguyên, không bị chuyển thành ảnh. Sau khi xuất, công cụ đối chiếu lại số trang và kích thước từng trang với bản gốc.
- Tọa độ được lưu theo đơn vị pt của trang đang hiển thị (đã tính /Rotate và CropBox), và quy đổi sang tọa độ PDF bằng nghịch đảo ma trận viewport của pdf.js.
- Thư viện chữ ký lưu trong trình duyệt (IndexedDB) trên máy của bạn. File dự án `.json` có kèm ảnh chữ ký và (tùy chọn) PDF gốc.

## Build lại sau khi sửa `src/app.html`
```bash
npm pack pdfjs-dist@3.11.174 pdf-lib@1.17.1   # giải nén mỗi gói vào thư mục cùng tên
python3 src/build.py <thư mục chứa pdfjs-dist-3.11.174/ và pdf-lib-1.17.1/>
```
