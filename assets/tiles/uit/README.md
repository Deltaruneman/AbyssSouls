# UIT — tile và nội thất

11 atlas PNG RGBA, mỗi atlas có 16 sprite theo lưới 4 × 4: tòa A–E, thư viện, căn tin, chỗ gửi xe, sân bóng, sân thượng E và sàn/tường chung. Tổng cộng 176 sprite.

Được tạo bằng công cụ imagegen tích hợp. `prompts.json` lưu toàn bộ prompt và thứ tự sprite. Ảnh UIT trong dự án là tham chiếu phong cách và vật liệu; bố trí là bản diễn giải cho gameplay.

`manifest.json` chứa kích thước ảnh thực tế và hình chữ nhật cắt từng sprite, chỉ số từ 0. Không giả định ảnh xuất ra đúng kích thước yêu cầu. `manifest.js` cung cấp cùng dữ liệu cho trình duyệt, kể cả khi mở trực tiếp `index.html` bằng `file://`.

`src/room_tiles.js` dựng sàn, tường, nội thất và ánh sáng từ atlas. Lưới trong `src/map.js` tiếp tục quyết định va chạm; sprite được đặt trong footprint của ô vật cản. Cửa, NPC, vật phẩm và các điểm tương tác vẫn do gameplay quản lý. Hai thang máy tòa E là nội thất; không tự thêm chức năng di chuyển mới.

F3 chồng lưới va chạm lên đồ họa; F4 chuyển về màu kiểm tra. Nếu atlas không tải được, renderer dùng phần hiển thị dự phòng.

Sau khi thay atlas hoặc prompt, dựng lại metadata và kiểm tra:

```powershell
node tools/build_tile_atlases.cjs
node tools/browser_smoke.cjs
node tools/browser_smoke.cjs --mobile-only
```

Kiểm tra trình duyệt tải đủ atlas, chụp 10 phòng và giữ phím di chuyển vào đồ vật để xác nhận va chạm. Các sprite xuất thêm có thể được chọn bằng chỉ số trong manifest khi mở rộng nội thất.
