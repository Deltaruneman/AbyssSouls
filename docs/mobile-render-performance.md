Tối ưu mobile và render ngày 13/12/2026

Phép đo dùng Edge không giao diện. Mỗi mẫu chạy khoảng hai giây trong cùng loại tình huống khám phá, với một sự cố còn hạn, HP và thể lực đầy. Desktop dùng 1440×900, DPR 1. Mobile mô phỏng dùng 390×844 hoặc 844×390, DPR 3. Bộ đếm DOM theo dõi HUD, bản đồ nhỏ, bản đồ lớn và điều khiển cảm ứng. Số lượt vẽ lấy từ renderer môi trường.

**Kết quả trước và sau**

| Tình huống | DOM trước | DOM sau | Lượt vẽ trước | Lượt vẽ sau | Chiều cao phòng trước | Chiều cao phòng sau |
|---|---:|---:|---:|---:|---:|---:|
| Desktop | 10285 | 13 | 121 | 121 | 738.0 px | 738.0 px |
| Mobile dọc | 10285 | 13 | 121 | 61 | 508.0 px | 706.0 px |
| Mobile ngang | 10285 | 13 | 121 | 60 | 155.1 px | 291.1 px |
| Tạm dừng | 968 | 0 | 121 | 0 | 738.0 px | 738.0 px |

Trong phép đo này, các lần thay đổi DOM khi khám phá giảm hơn 99%. Chiều cao khung phòng tăng khoảng 39% ở màn hình dọc và 88% ở màn hình ngang. Các con số là chiều cao vùng vẽ, kích thước bản đồ đầy đủ còn phụ thuộc tỷ lệ phòng. Nút Phóng gần cho phép xem lớn hơn và camera bám theo người chơi, còn Toàn phòng trở về góc nhìn ban đầu.

**Các thay đổi chính**

- Dùng một vòng requestAnimationFrame cho đồng hồ thế giới và khám phá. Thời gian game, di chuyển và AI được cập nhật theo nhịp khung hình của trình duyệt.
- Phần khám phá vẽ tối đa 30 FPS trên mobile và 60 FPS trên desktop. Nhịp vẽ được kiểm tra cả khi đang di chuyển. Trận chiến và QTE giữ vòng hoạt ảnh riêng.
- Kiểm tra giao diện tối đa mỗi 100 ms. HUD, bản đồ và điều khiển chỉ ghi DOM khi dữ liệu tương ứng thay đổi. Giữ nguyên phần tử số ĐRL thay vì dựng lại HTML.
- ResizeObserver đánh dấu khi cần đo lại canvas. Độ phân giải canvas giới hạn DPR 2. Ở hai mẫu mobile trên, tổng pixel canvas giảm dù khung phòng lớn hơn.
- Dùng lại mặt nạ ánh sáng khi người chơi đứng yên. Vầng sáng đèn được dựng sẵn ở nửa độ phân giải.
- Canvas ngừng vẽ khi tạm dừng hoặc che bởi menu, trừ khi phòng, ảnh, kích thước hoặc trạng thái hiển thị thay đổi. Trang bị ẩn bỏ qua cập nhật phòng.
- Joystick và các nút cảm ứng nổi trên phòng, giữ mục tiêu chạm tối thiểu 44 px. Cả chiều dọc và ngang có bản đồ, túi đồ, nhật ký, tương tác, chạy và phóng gần.

Ở mẫu di chuyển mobile, renderer vẽ 61 lượt trong 2.02 giây. Kiểm tra giữ phím trong hai giây xác nhận nhân vật đi hơn năm ô và đồng hồ tiến bình thường.

Số liệu trên đo hành vi render và DOM trong trình duyệt mô phỏng. Chưa đo FPS ổn định, nhiệt độ hoặc thời lượng pin trên điện thoại thật.

Chạy lại bằng các lệnh sau.

```powershell
node tools/browser_smoke.cjs --performance-only
node tools/browser_smoke.cjs --mobile-only
node --test tools/*.test.cjs
```
